import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ user: vi.fn(), session: vi.fn(), destroy: vi.fn(), upsert: vi.fn(), devices: vi.fn(), forget: vi.fn(), revoke: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: mocks.user, currentSession: mocks.session, destroySession: mocks.destroy }));
vi.mock("@/lib/device", () => ({ deviceFingerprint: () => "current-browser", deviceName: () => "Chrome on Windows" }));
vi.mock("@/lib/rate-limit", () => ({ clientIp: () => "192.0.2.1" }));
vi.mock("@/lib/db", () => ({ db: { device: { upsert: mocks.upsert, findMany: mocks.devices }, $transaction: mocks.transaction } }));
import { POST } from "@/app/api/auth/logout/route";
const request = (body?: object) => new Request("http://localhost/api/auth/logout", { method: "POST", ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
beforeEach(() => {
  vi.resetAllMocks(); mocks.user.mockResolvedValue({ id: "owner" }); mocks.session.mockResolvedValue({ id: "session-1", userId: "owner", deviceId: "device-1" });
  mocks.devices.mockResolvedValue([{ id: "device-1" }]); mocks.transaction.mockImplementation(async callback => callback({ device: { updateMany: mocks.forget }, authSession: { deleteMany: mocks.revoke } }));
});
describe("logout device choice", () => {
  it("clears an expired session without granting remembered-device trust", async () => {
    mocks.user.mockResolvedValue(null);
    expect((await POST(request({ rememberDevice: true }))).status).toBe(200);
    expect(mocks.destroy).toHaveBeenCalledOnce(); expect(mocks.upsert).not.toHaveBeenCalled(); expect(mocks.devices).not.toHaveBeenCalled();
  });
  it("remembers only the authenticated account's current browser", async () => {
    expect((await POST(request({ rememberDevice: true }))).status).toBe(200);
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { userId_fingerprint: { userId: "owner", fingerprint: "current-browser" } }, create: expect.objectContaining({ userId: "owner", trusted: true }) }));
    expect(mocks.destroy).toHaveBeenCalledOnce();
  });
  it("forgets only owned devices and revokes their associated sessions", async () => {
    expect((await POST(request({ rememberDevice: false }))).status).toBe(200);
    expect(mocks.devices).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId: "owner" }) }));
    expect(mocks.forget).toHaveBeenCalledWith({ where: { userId: "owner", id: { in: ["device-1"] } }, data: { trusted: false } });
    expect(mocks.revoke).toHaveBeenCalledWith({ where: { userId: "owner", deviceId: { in: ["device-1"] } } });
    expect(mocks.destroy).toHaveBeenCalledOnce();
  });
  it("never grants device trust without a valid owned session", async () => {
    mocks.session.mockResolvedValue({ id: "other-session", userId: "someone-else" });
    expect((await POST(request({ rememberDevice: true }))).status).toBe(401);
    expect(mocks.upsert).not.toHaveBeenCalled(); expect(mocks.forget).not.toHaveBeenCalled();
  });
  it("rejects caller-provided account identifiers", async () => {
    expect((await POST(request({ rememberDevice: true, userId: "victim" }))).status).toBe(400);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("keeps basic logout compatible and clears its session without changing device trust", async () => {
    expect((await POST(request())).status).toBe(200);
    expect(mocks.destroy).toHaveBeenCalledOnce(); expect(mocks.upsert).not.toHaveBeenCalled(); expect(mocks.devices).not.toHaveBeenCalled();
  });
  it("preserves remembered-device trust when the logout dialog sends an empty choice", async () => {
    expect((await POST(request({}))).status).toBe(200);
    expect(mocks.destroy).toHaveBeenCalledOnce();
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.devices).not.toHaveBeenCalled();
    expect(mocks.forget).not.toHaveBeenCalled();
    expect(mocks.revoke).not.toHaveBeenCalled();
  });
  it("does not expose database errors or silently log out when the trust update fails", async () => {
    mocks.upsert.mockRejectedValue(new Error("private database configuration"));
    const response = await POST(request({ rememberDevice: true })); expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("private database configuration"); expect(mocks.destroy).not.toHaveBeenCalled();
  });
});
