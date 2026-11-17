import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ session: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { notification: { updateMany: mocks.update } } }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: mocks.session }));
import { PATCH } from "@/app/api/notifications/[id]/route";
import { POST } from "@/app/api/notifications/read-all/route";

const params = { params: Promise.resolve({ id: "notice-1" }) };
const request = (body: unknown) => new Request("http://localhost/api/notifications/notice-1", {
  method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({ id: "user-1" });
  mocks.update.mockResolvedValue({ count: 1 });
});
describe("notification read controls", () => {
  it("updates a complete stack while restricting every ID to the current user", async () => {
    expect((await PATCH(request({ read: true, ids: ["notice-1", "notice-2"] }), params)).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: { in: ["notice-1", "notice-2"] }, userId: "user-1" },
      data: { readAt: expect.any(Date) },
    });
  });
  it("marks all unread items for the current user and redirects with GET", async () => {
    const response = await POST(request({}));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/dashboard/notifications");
    expect(mocks.update).toHaveBeenCalledWith({
      where: { userId: "user-1", readAt: null }, data: { readAt: expect.any(Date) },
    });
  });
  it("requires a session for mark all read", async () => {
    mocks.session.mockResolvedValue(null);
    expect((await POST(request({}))).status).toBe(404);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("marks only a notification belonging to the current user as read", async () => {
    expect((await PATCH(request({ read: true }), params)).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "notice-1", userId: "user-1" }, data: { readAt: expect.any(Date) },
    });
  });
  it("marks an owned notification unread", async () => {
    expect((await PATCH(request({ read: false }), params)).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "notice-1", userId: "user-1" }, data: { readAt: null },
    });
  });
  it("does not disclose or alter another user's notification", async () => {
    mocks.update.mockResolvedValue({ count: 0 });
    expect((await PATCH(request({ read: true }), params)).status).toBe(404);
    expect(mocks.update.mock.calls[0][0].where.userId).toBe("user-1");
  });
  it("requires a session", async () => {
    mocks.session.mockResolvedValue(null);
    expect((await PATCH(request({ read: true }), params)).status).toBe(404);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it.each([{}, { read: "yes" }, { read: true, userId: "other-user" }])("rejects invalid updates: %j", async body => {
    expect((await PATCH(request(body), params)).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
