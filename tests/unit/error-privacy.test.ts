import { describe, expect, it, vi } from "vitest";
import { createElement, type ReactElement } from "react";
const { renderToStaticMarkup } = require("react-dom/server") as { renderToStaticMarkup(element: ReactElement): string };
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
import PageError from "@/app/error";
import GlobalError from "@/app/global-error";
import { databaseConnectionUrl, retryableDatabaseRead, safeDatabaseError } from "@/lib/database-connection";

const internalMessage = "Invalid prisma.user.findFirst() invocation DATABASE_URL=postgresql://secret-user:secret-password@private-host.example/private_db SELECT * FROM User";
describe("safe error screens", () => {
  it.each([PageError, GlobalError])("never renders internal messages or stacks", Component => {
    const error = Object.assign(new Error(internalMessage), { stack: internalMessage });
    const markup = renderToStaticMarkup(createElement(Component, { error, reset: () => {} }));
    expect(markup).toContain("Something went wrong");
    for (const privateText of ["secret-user", "secret-password", "private-host", "DATABASE_URL", "SELECT", "prisma.user", "<pre"]) {
      expect(markup).not.toContain(privateText);
    }
  });
});
describe("database connection resilience", () => {
  it("gives Neon time to wake up while preserving credentials and SSL options", () => {
    const url = new URL(databaseConnectionUrl("postgresql://demo:example@sample.neon.tech/db?sslmode=require")!);
    expect(url.searchParams.get("connect_timeout")).toBe("15");
    expect(url.searchParams.get("pool_timeout")).toBe("15");
    expect(url.searchParams.get("sslmode")).toBe("require");
    expect(url.username).toBe("demo"); expect(url.password).toBe("example");
  });
  it("respects explicit connection settings and non-Neon databases", () => {
    const url = new URL(databaseConnectionUrl("postgresql://demo:example@sample.neon.tech/db?connect_timeout=30&pool_timeout=20")!);
    expect(url.searchParams.get("connect_timeout")).toBe("30");
    expect(url.searchParams.get("pool_timeout")).toBe("20");
    expect(databaseConnectionUrl("postgresql://localhost/db")).toBe("postgresql://localhost/db");
    expect(databaseConnectionUrl(undefined)).toBeUndefined();
  });
  it("retries only connection failures during read operations", () => {
    expect(retryableDatabaseRead("findFirst", { code: "P1001" })).toBe(true);
    expect(retryableDatabaseRead("count", { code: "P1017" })).toBe(true);
    expect(retryableDatabaseRead("create", { code: "P1001" })).toBe(false);
    expect(retryableDatabaseRead("update", { code: "P1001" })).toBe(false);
    expect(retryableDatabaseRead("deleteMany", { code: "P1001" })).toBe(false);
    expect(retryableDatabaseRead("findMany", { code: "P2002" })).toBe(false);
  });
  it("strips connection details and stack contents from database failures", () => {
    const safe = safeDatabaseError(Object.assign(new Error(internalMessage), { code: "P1001" }));
    expect(safe.message).toBe("The service is temporarily unavailable. Please try again in a moment.");
    expect(safe.code).toBe("P1001");
    expect(safe.stack).not.toContain("secret-password");
    expect(safe).not.toHaveProperty("cause");
    expect(safeDatabaseError({ code: internalMessage }).code).toBe("DATABASE_ERROR");
  });
});
