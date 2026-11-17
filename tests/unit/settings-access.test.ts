import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ user: vi.fn() }));
vi.mock("next/headers", () => ({ headers: () => new Headers({ host: "localhost:3000" }) }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: mocks.user }));
import { settingsAccess } from "@/lib/settings-access";
beforeEach(() => { vi.clearAllMocks(); mocks.user.mockResolvedValue(null); });
describe("settings mutation access", () => {
  it("blocks unauthenticated access", async () => {
    expect(((await settingsAccess()) as Response).status).toBe(404);
  });
  it("allows a signed-in account", async () => {
    const user = { id: "user-1" }; mocks.user.mockResolvedValue(user);
    expect(await settingsAccess()).toBe(user);
  });
});
