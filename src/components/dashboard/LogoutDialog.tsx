"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import FormDialog from "@/components/ui/FormDialog";

export default function LogoutDialog({ open, onClose, rememberedDevice = false }: { open: boolean; onClose: () => void; rememberedDevice?: boolean }) {
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const busy = working || pending;
  const close = () => { if (!busy) { setError(""); onClose(); } };
  const logout = async (rememberDevice?: boolean) => {
    if (busy) return;
    setWorking(true); setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rememberDevice }) });
      if (!response.ok) {
        setError("Could not log out. Please try again."); return;
      }
      startTransition(() => { router.push("/"); router.refresh(); });
    } catch { setError("Could not log out. Check your connection and try again."); }
    finally { setWorking(false); }
  };
  return <FormDialog open={open} onClose={close} labelledBy="logout-heading">
    <div className="modal-surface">
      <h2 id="logout-heading" className="text-xl font-extrabold text-forest-900">{rememberedDevice ? "Log out?" : "Remember this device?"}</h2>
      {!rememberedDevice && <p className="mt-3 text-sm leading-relaxed text-ink-soft">You’ll still need your password next time. A remembered device can skip email verification.</p>}
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="mt-6 grid gap-3 [@media(max-height:500px)]:grid-cols-2">
        {!rememberedDevice && <button type="button" disabled={busy} aria-busy={busy} className="btn-primary btn-sm min-h-11" onClick={() => logout(true)}>{busy ? "Logging out…" : "Remember & log out"}</button>}
        <button type="button" disabled={busy} aria-busy={busy} className="btn-danger-outline btn-sm min-h-11" onClick={() => logout(rememberedDevice ? undefined : false)}>{busy ? "Logging out…" : "Log out"}</button>
        <button type="button" disabled={busy} className={`btn-secondary btn-sm min-h-11 ${rememberedDevice ? "" : "[@media(max-height:500px)]:col-span-2"}`} onClick={close}>Cancel</button>
      </div>
    </div>
  </FormDialog>;
}
