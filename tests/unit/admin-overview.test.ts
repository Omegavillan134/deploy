import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ count: vi.fn(), users: vi.fn(), classes: vi.fn(), submissions: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { user: { count: mocks.count, findMany: mocks.users }, class: { count: mocks.classes }, submission: { count: mocks.submissions } } }));
import AdminOverview from "@/components/dashboard/AdminOverview";
beforeEach(() => { vi.resetAllMocks(); mocks.count.mockResolvedValue(1); mocks.classes.mockResolvedValue(1); mocks.submissions.mockResolvedValue(0); mocks.users.mockResolvedValue([]); });
describe("newest accounts on admin overview", () => {
  it("excludes administrators before applying the newest-account limit", async () => {
    await AdminOverview({ firstName: "Admin" });
    expect(mocks.users).toHaveBeenCalledWith(expect.objectContaining({ where: { role: { in: ["STUDENT", "TEACHER"] } }, take: 12, orderBy: { createdAt: "desc" } }));
  });
});
