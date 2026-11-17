import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, type ReactElement } from "react";
import { createRequire } from "module";
const { renderToStaticMarkup } = createRequire(import.meta.url)("react-dom/server") as { renderToStaticMarkup: (element: ReactElement) => string };

const mocks = vi.hoisted(() => ({ session: vi.fn(), update: vi.fn(), notify: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { user: { update: mocks.update, findMany: mocks.findMany } } }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: mocks.session }));
vi.mock("@/lib/notify", () => ({ notify: mocks.notify }));
import { PATCH } from "@/app/api/admin/users/[id]/route";
import AdminUsersPage from "@/app/dashboard/admin/users/page";
import UsersClient from "@/components/dashboard/admin/UsersClient";

const params = { params: Promise.resolve({ id: "teacher-1" }) };
const request = (body: object) => new Request("http://localhost/api/admin/users/teacher-1", {
  method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({ id: "admin-1", role: "ADMIN" });
  mocks.update.mockResolvedValue({ id: "teacher-1" });
  mocks.notify.mockResolvedValue(undefined);
  mocks.findMany.mockResolvedValue([]);
});

describe("user management excludes administrators", () => {
  it("fetches only student and teacher accounts", async () => {
    await AdminUsersPage();
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { role: { in: ["STUDENT", "TEACHER"] } } }));
  });
  it("never renders administrators or an Admin role filter", () => {
    const common = { studentNumber: null, lastName: "Account", approved: true, createdAt: "2026-11-15T00:00:00Z" };
    const html = renderToStaticMarkup(createElement(UsersClient, { users: [
      { ...common, id: "admin", firstName: "Hidden administrator", email: "admin@example.test", role: "ADMIN" },
      { ...common, id: "student", firstName: "Visible student", email: "student@example.test", role: "STUDENT" },
      { ...common, id: "teacher", firstName: "Visible teacher", email: "teacher@example.test", role: "TEACHER" },
    ] }));
    expect(html).toContain("Visible student");
    expect(html).toContain("Visible teacher");
    expect(html).not.toContain("Hidden administrator");
    expect(html).not.toContain("admin@example.test");
    expect(html).not.toMatch(/>\s*Admin\s*</);
  });
});
describe("admin user updates", () => {
  it.each([{ role: "ADMIN" }, { approved: true, role: "ADMIN" }, { role: "STUDENT", password: "test-password" }])(
    "rejects removed role changes, including mixed approval payloads: %j", async body => {
      expect((await PATCH(request(body), params)).status).toBe(400);
      expect(mocks.update).not.toHaveBeenCalled();
    });
  it("keeps teacher approval working without changing roles", async () => {
    expect((await PATCH(request({ approved: true }), params)).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "teacher-1" }, data: { approved: true } });
    expect(mocks.notify).toHaveBeenCalledOnce();
  });
  it("still rejects non-admin requests", async () => {
    mocks.session.mockResolvedValue({ id: "student-1", role: "STUDENT" });
    expect((await PATCH(request({ approved: true }), params)).status).toBe(404);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});

