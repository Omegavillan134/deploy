import { describe, expect, it } from "vitest";
import { createElement, type ReactElement } from "react";
import { createRequire } from "module";
const { renderToStaticMarkup } = createRequire(import.meta.url)("react-dom/server") as { renderToStaticMarkup: (element: ReactElement) => string };
import AccountCard, { type AccountSummary } from "@/components/dashboard/admin/AccountCard";
const student: AccountSummary = { id: "student", firstName: "Sample", lastName: "Student", email: "sample@cvsu.edu.ph", role: "STUDENT", studentNumber: "0012-2026", createdAt: "2026-11-17T00:00:00Z" };
const render = (user: AccountSummary) => renderToStaticMarkup(createElement(AccountCard, { user }));
describe("shared admin account cards", () => {
  it("shows student IDs without removing leading zeros", () => {
    const html = render(student);
    expect(html).toContain("Student ID");
    expect(html).toContain("0012-2026");
  });
  it("identifies older student accounts that have not added an ID", () => {
    expect(render({ ...student, studentNumber: null })).toContain("Not added");
    expect(render({ ...student, studentNumber: "   " })).toContain("Not added");
  });
  it("never shows a student-ID field for teachers", () => {
    const html = render({ ...student, role: "TEACHER" });
    expect(html).not.toContain("Student ID");
    expect(html).not.toContain("0012-2026");
  });
  it("does not expose an administrator even if mistakenly passed to the card", () => {
    expect(render({ ...student, role: "ADMIN" })).toBe("");
  });
  it("preserves complete long names and emails", () => {
    const firstName = "A".repeat(100), email = "long".repeat(40) + "@cvsu.edu.ph";
    const html = render({ ...student, firstName, email });
    expect(html).toContain(firstName);
    expect(html).toContain(email);
    expect(html).not.toContain("truncate");
  });
});
