import { TERMS_VERSION, PRIVACY_VERSION } from "@/lib/legal";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ pending: vi.fn(), claim: vi.fn(), transaction: vi.fn(), remove: vi.fn(), attempts: vi.fn(), existing: vi.fn(), create: vi.fn(), approval: vi.fn(), enroll: vi.fn(), establish: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: {
  $transaction: mocks.transaction,
  pendingRegistration: { findUnique: mocks.pending, delete: mocks.remove, deleteMany: mocks.claim, update: mocks.attempts }, user: { findUnique: mocks.existing, create: mocks.create },
} }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => ({ ok: true }), clientIp: () => "127.0.0.1" }));
vi.mock("@/lib/auth/common", () => ({ hashOtp: (code: string) => code, enrollMethod: mocks.enroll, establishSession: mocks.establish }));
vi.mock("@/lib/auth/session", () => ({ publicUser: (user: { id: string }) => ({ id: user.id }) }));
vi.mock("@/lib/admin-notifications", () => ({ notifyTeacherApproval: mocks.approval }));
import { POST } from "@/app/api/auth/register/verify/route";

const request = (code = "123456") => new Request("http://localhost/api/auth/register/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "teacher@cvsu.edu.ph", code, acceptTerms: true, termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION }) });
beforeEach(() => {
  vi.resetAllMocks();
  mocks.claim.mockResolvedValue({ count: 1 });
  mocks.transaction.mockImplementation(async run => run({ pendingRegistration: { deleteMany: mocks.claim }, user: { create: mocks.create } }));
  mocks.pending.mockResolvedValue({ id: "pending-1", role: "TEACHER", codeHash: "123456", expiresAt: new Date(Date.now() + 60_000), attempts: 0, firstName: "Sample", lastName: "Teacher", passwordHash: "private-hash" });
  mocks.existing.mockResolvedValue(null);
  mocks.create.mockResolvedValue({ id: "teacher-1", role: "TEACHER", email: "teacher@cvsu.edu.ph", firstName: "Sample", lastName: "Teacher", approved: false });
  mocks.approval.mockResolvedValue(undefined);
});

describe("teacher approval alerts after email verification", () => {
  it.each([
    { acceptTerms: false },
    { acceptTerms: undefined },
    { acceptTerms: "true" },
    { termsVersion: "old-version" },
    { privacyVersion: "old-version" },
  ])("requires current policy acceptance before account creation: %j", async overrides => {
    const response = await POST(new Request("http://localhost/api/auth/register/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "teacher@cvsu.edu.ph", code: "123456", acceptTerms: true, termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION, ...overrides }) }));
    expect(response.status).toBe(400);
    expect(mocks.pending).not.toHaveBeenCalled();
    expect(mocks.claim).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("records the accepted versions and server timestamp with the verified account", async () => {
    expect((await POST(request())).status).toBe(201);
    expect(mocks.create).toHaveBeenCalledWith({ data: expect.objectContaining({ agreement: { create: { termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION, acceptedAt: expect.any(Date) } } }) });
  });
  it("rejects a code already claimed by a simultaneous verification", async () => {
    mocks.claim.mockResolvedValue({ count: 0 });
    expect((await POST(request())).status).toBe(401);
    expect(mocks.create).not.toHaveBeenCalled(); expect(mocks.establish).not.toHaveBeenCalled(); expect(mocks.approval).not.toHaveBeenCalled();
  });
  it("notifies admins after creating a verified teacher awaiting approval", async () => {
    const response = await POST(request());
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ awaitingApproval: true });
    expect(mocks.approval).toHaveBeenCalledWith(expect.objectContaining({ id: "teacher-1", approved: false }));
    expect(mocks.establish).not.toHaveBeenCalled();
  });
  it("does not notify for invalid verification codes", async () => {
    expect((await POST(request("000000"))).status).toBe(401);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.approval).not.toHaveBeenCalled();
  });
  it("does not notify again for an existing registered account", async () => {
    mocks.existing.mockResolvedValue({ id: "teacher-1" });
    expect((await POST(request())).status).toBe(409);
    expect(mocks.approval).not.toHaveBeenCalled();
  });
  it("keeps student registration working without an admin approval alert", async () => {
    mocks.pending.mockResolvedValue({ ...(await mocks.pending()), role: "STUDENT", studentNumber: "2026-00001" });
    mocks.create.mockResolvedValue({ id: "student-1", role: "STUDENT", studentNumber: "2026-00001" });
    expect((await POST(request())).status).toBe(201);
    expect(mocks.approval).not.toHaveBeenCalled();
    expect(mocks.establish).toHaveBeenCalledOnce();
    expect(mocks.create).toHaveBeenCalledWith({ data: expect.objectContaining({ role: "STUDENT", approved: true }) });
  });
  it("does not fail registration when an alert cannot be delivered", async () => {
    mocks.approval.mockRejectedValue(new Error("Unavailable"));
    expect((await POST(request())).status).toBe(201);
  });
  it("requires older pending student registrations to add an ID before activation", async () => {
    mocks.pending.mockResolvedValue({ ...(await mocks.pending()), role: "STUDENT", studentNumber: null });
    expect((await POST(request())).status).toBe(400);
    expect(mocks.claim).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled();
  });
  it("handles a duplicate Student ID without exposing database errors", async () => {
    mocks.pending.mockResolvedValue({ ...(await mocks.pending()), role: "STUDENT", studentNumber: "2026-00001" });
    mocks.create.mockRejectedValue({ code: "P2002", message: "private database values" });
    const response = await POST(request());
    expect(response.status).toBe(409); expect(await response.text()).not.toContain("private database");
    expect(mocks.establish).not.toHaveBeenCalled();
  });
});
