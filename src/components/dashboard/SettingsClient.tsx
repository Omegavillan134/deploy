"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/ui/Icon";
import SelectField from "@/components/ui/SelectField";
import LocalDateTime from "@/components/ui/LocalDateTime";
import { type AccountSettings } from "@/lib/settings";
import { useSettingsAppearance } from "./SettingsAppearance";
import styles from "./SettingsClient.module.css";
import SettingsSecurityList from "./SettingsSecurityList";
import { useRememberLoadingLayout } from "./LoadingLayoutMemory";
import StudentIdField from "./StudentIdField";
import FormDialog from "@/components/ui/FormDialog";
import progress from "./class/MembershipAction.module.css";

type Session = { id: string; name: string; current: boolean; createdAt: string; expiresAt: string };
type Device = { id: string; name: string; lastSeenAt: string };
type User = { firstName: string; lastName: string; email: string; role: string; studentNumber: string | null; approved: boolean; hasPassword: boolean };
type SecurityAction = { action: "signOutSession" | "forgetDevice"; id: string } | { action: "signOutOthers" };
const tabs = [
  { id: "profile", label: "Profile", icon: "person" },
  { id: "security", label: "Security", icon: "admin_panel_settings" },
  { id: "notifications", label: "Notifications", icon: "notifications" },
  { id: "appearance", label: "Appearance", icon: "settings" },
];
function Toggle({ checked, label, disabled, onChange }: { checked: boolean; label: string; disabled: boolean; onChange: () => void }) {
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} disabled={disabled} onClick={onChange} className={styles.switch} />;
}

export default function SettingsClient({ user, saved, sessions, devices }: {
  user: User; saved: AccountSettings; sessions: Session[]; devices: Device[]; }) {
  const router = useRouter();
  useRememberLoadingLayout("/dashboard/settings", { profileFields: user.role === "STUDENT" ? 6 : 5 });
  const { preview: previewAppearance, reset: resetAppearance } = useSettingsAppearance();
  const [tab, setTab] = useState("profile");
  const [draft, setDraft] = useState(saved);
  const [baseline, setBaseline] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; body: string; payload: SecurityAction } | null>(null);
  const [securityWait, setSecurityWait] = useState(3);
  const securityStarted = useRef(0);
  useEffect(() => {
    if (confirm?.payload.action !== "forgetDevice") return;
    securityStarted.current = performance.now(); setSecurityWait(3);
    const timer = window.setInterval(() => setSecurityWait(Math.max(0, Math.ceil((3000 - (performance.now() - securityStarted.current)) / 1000))), 100);
    return () => window.clearInterval(timer);
  }, [confirm]);
  const confirmation = useRef<HTMLDialogElement>(null);
  const passwordForm = useRef<HTMLFormElement>(null);
  const [passwordReady, setPasswordReady] = useState(false);
  const [passwordConfirm, setPasswordConfirm] = useState(false);
  const [passwordWait, setPasswordWait] = useState(3);
  const passwordStarted = useRef(0);
  useEffect(() => {
    if (!passwordConfirm) return;
    const tick = () => setPasswordWait(Math.max(0, Math.ceil((3000 - (performance.now() - passwordStarted.current)) / 1000)));
    tick();
    const timer = window.setInterval(tick, 100);
    return () => window.clearInterval(timer);
  }, [passwordConfirm]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
  useEffect(() => { setBaseline(saved); setDraft(saved); }, [saved]);
  useEffect(() => { previewAppearance({ textSize: draft.textSize, reducedMotion: draft.reducedMotion, theme: draft.theme }); },
    [draft.textSize, draft.reducedMotion, draft.theme, previewAppearance]);
  useEffect(() => () => resetAppearance(), [resetAppearance]);
  useEffect(() => {
    if (confirm && !confirmation.current?.open) confirmation.current?.showModal();
    if (!confirm && confirmation.current?.open) confirmation.current?.close();
  }, [confirm]);
  const changeTab = (value: string) => { setTab(value); setMessage(null); setPasswordReady(false); };
  const update = <K extends keyof AccountSettings>(key: K, value: AccountSettings[K]) => {
    setDraft(current => ({ ...current, [key]: value })); setMessage(null);
  };
  const send = async (path: string, method: string, body: object) => {
    const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (response.status >= 500) throw new Error("The service is temporarily unavailable. Please try again in a moment.");
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error ?? "Could not save changes. Please try again.");
    return data;
  };
  const save = async () => {
    if (busy) return;
    setBusy(true); setMessage(null);
    try {
      await send("/api/settings/preferences", "PATCH", draft);
      setBaseline(draft); setMessage({ text: "Preferences saved.", error: false }); router.refresh();
    } catch (error) { setMessage({ text: error instanceof Error ? error.message : "Could not save preferences.", error: true }); }
    finally { setBusy(false); }
  };
  const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (busy) return;
    const data = new FormData(event.currentTarget);
    if (data.get("newPassword") !== data.get("confirmPassword")) {
      setMessage({ text: "The new passwords do not match.", error: true }); return;
    }
    setMessage(null); setPasswordWait(3); passwordStarted.current = performance.now(); setPasswordConfirm(true);
  };
  const confirmPasswordChange = async () => {
    if (!passwordConfirm || busy || passwordWait > 0 || performance.now() - passwordStarted.current < 3000) return;
    const form = passwordForm.current;
    if (!form || !form.reportValidity()) { setPasswordConfirm(false); return; }
    const data = new FormData(form);
    if (data.get("newPassword") !== data.get("confirmPassword")) {
      setPasswordConfirm(false); setMessage({ text: "The new passwords do not match.", error: true }); return;
    }
    setPasswordConfirm(false);
    setBusy(true); setMessage(null);
    try {
      await send("/api/settings/password", "POST", Object.fromEntries(data));
      passwordForm.current?.reset(); setPasswordReady(false); setMessage({ text: "Password changed. You are still signed in. All other sessions have been signed out.", error: false }); router.refresh();
    } catch (error) { setMessage({ text: error instanceof Error ? error.message : "Could not change password.", error: true }); }
    finally { setBusy(false); }
  };
  const securityAction = async () => {
    if (!confirm || busy) return;
    if (confirm.payload.action === "forgetDevice" && (securityWait > 0 || performance.now() - securityStarted.current < 3000)) return;
    setBusy(true); setMessage(null);
    try {
      const result = await send("/api/settings/security", "POST", confirm.payload);
      setConfirm(null);
      if (result.signedOut) router.replace("/login");
      else setMessage({ text: "Security settings updated.", error: false });
      router.refresh();
    } catch (error) { setConfirm(null); setMessage({ text: error instanceof Error ? error.message : "Could not update security settings.", error: true }); }
    finally { setBusy(false); }
  };
  const controls = <div>
    <div className={styles.actions}>
      <button type="button" className="btn-primary btn-sm" onClick={save} disabled={busy || !dirty}>{busy ? "Saving…" : "Save preferences"}</button>
      <button type="button" className="btn-outline btn-sm" onClick={() => { setDraft(baseline); setMessage(null); }} disabled={busy || !dirty}>Reset changes</button>
      {dirty && <span className="text-xs font-semibold text-amber-700" role="status">Unsaved changes</span>}
    </div>
  </div>;
  return <div className={styles.screen}>
    <h1 className="dash-title">Settings</h1>
    <section className={`card ${styles.panel}`}>
      <div className={styles.tabs} role="tablist" aria-label="Account settings">
        {tabs.map((item, index) => <button key={item.id} id={`settings-tab-${item.id}`} type="button" role="tab"
          aria-label={item.label}
          aria-selected={tab === item.id} aria-controls="settings-content" tabIndex={tab === item.id ? 0 : -1}
          className={styles.tab} onClick={() => changeTab(item.id)} onKeyDown={event => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
            changeTab(tabs[next].id); document.getElementById(`settings-tab-${tabs[next].id}`)?.focus();
          }}>
          <Icon name={item.icon} /><span className={styles.tabLabel}>{item.label}</span>
        </button>)}
      </div>
      <div id="settings-content" role="tabpanel" aria-labelledby={`settings-tab-${tab}`} tabIndex={0} className={styles.body}>
        {message && <p role={message.error ? "alert" : "status"} className={styles.status} data-error={message.error}>{message.text}</p>}
        {tab === "profile" && <section className={styles.section}>
          <div className={styles.avatar}><span className={styles.initials}>{user.firstName[0]}{user.lastName[0]}</span>
            <div><strong>{user.firstName} {user.lastName}</strong><small>{user.role.toLowerCase()}</small></div>
          </div>
          <h2>Account details</h2>
          <dl className={styles.grid}>
            {[["First name", user.firstName], ["Last name", user.lastName], ["School email", user.email],
              ["Role", user.role.toLowerCase()],
              ["Account status", user.approved ? "Active" : "Awaiting approval"]].map(([label, value]) =>
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
          {user.role === "STUDENT" && <dl className="mt-5"><StudentIdField value={user.studentNumber} /></dl>}
        </section>}
        {tab === "security" && <>
          <section className={`${styles.section} ${styles.securitySummary}`}>
            <h2>Sign-in security</h2>
            <div className={styles.row}><strong>Password</strong><span className={styles.badge}>{user.hasPassword ? "Configured" : "Not set up"}</span></div>
            <div className={styles.row}><strong>Email verification</strong><span className={styles.badge}>Required on new devices</span></div>
          </section>
          <section className={styles.section}>
            <h2>Change password</h2>
            <form ref={passwordForm} onSubmit={changePassword} className={styles.form} onInput={event => setPasswordReady(Array.from(event.currentTarget.querySelectorAll("input")).every(field => !!field.value && field.validity.valid))}>
              <div className={styles.grid}>
                <label className={styles.field}>Current password<input className="input-field" name="currentPassword" type="password" autoComplete="current-password" required disabled={busy} /></label>
                <label className={styles.field}>New password<input className="input-field" name="newPassword" type="password" autoComplete="new-password" required minLength={10} maxLength={72} disabled={busy} /></label>
                <label className={styles.field}>Confirm new password<input className="input-field" name="confirmPassword" type="password" autoComplete="new-password" required minLength={10} maxLength={72} disabled={busy} /></label>
              </div>
              <div><button className="btn-primary btn-sm" type="submit" disabled={busy || !user.hasPassword || !passwordReady}>Change password</button></div>
            </form>
          </section>
          <section className={styles.section}>
            <h2>Active sessions</h2>
            {sessions.length ? <SettingsSecurityList label="Active sessions">{sessions.map(session => <div className={styles.row} key={session.id}>
              <div className={styles.detail}><strong>{session.name}</strong>{session.current && <span className={styles.badge}>This session</span>}
                <p>Signed in <LocalDateTime value={session.createdAt} /><br />Expires <LocalDateTime value={session.expiresAt} /></p>
              </div>
              <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={() => setConfirm({
                title: "Sign out of this session?",
                body: session.current ? "You will need to sign in again to continue." : "This session will lose access to your account.",
                payload: { action: "signOutSession", id: session.id },
              })}>Sign out</button>
            </div>)}</SettingsSecurityList> : <p className={styles.explanation}>{"No active sessions."}</p>}
            <div className={styles.securityActions}>
            <button type="button" className="btn-outline btn-sm" disabled={busy || !sessions.some(s => !s.current)} onClick={() => setConfirm({
              title: "Sign out other sessions?", body: "All sessions except the one you are using will be signed out. Remembered devices stay remembered.",
              payload: { action: "signOutOthers" },
            })}>Sign out other sessions</button>
            </div>
          </section>
          <section className={styles.section}>
            <h2>Remembered devices</h2>
            {devices.length ? <SettingsSecurityList label="Remembered devices">{devices.map(device => <div className={styles.row} key={device.id}>
              <div className={styles.detail}><strong>{device.name}</strong><p>Last seen <LocalDateTime value={device.lastSeenAt} /></p></div>
              <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={() => { setSecurityWait(3); setConfirm({
                title: "Forget this device?", body: "Its associated sessions will be signed out, and an email code will be required next time. If you are using this device, you will be signed out too.",
                payload: { action: "forgetDevice", id: device.id },
              }); }}>Forget device</button>
            </div>)}</SettingsSecurityList> : <p className={styles.explanation}>No remembered devices.</p>}
          </section>
        </>}
        {tab === "notifications" && <section className={styles.section}>
          <h2>{user.role === "ADMIN" ? "Admin alerts" : user.role === "TEACHER" ? "Submission notifications" : "Class notifications"}</h2>
          {user.role === "ADMIN" ? ["Teacher approvals", "Security alerts"].map(title => <div className={styles.row} key={title}>
            <div className={styles.detail}><strong>{title}</strong></div><span className={styles.badge}>Always enabled</span>
          </div>) : ([
            ["courseworkNotifications", user.role === "TEACHER" ? "Student submissions" : "Assignments, grades and revisions"],
            ...(user.role === "STUDENT" ? [["announcementNotifications", "Class announcements"] as const] : []),
          ] as const).map(([key, title]) => <div className={styles.row} key={key}>
            <div className={styles.detail}><strong>{title}</strong></div>
            <Toggle label={title} checked={draft[key]} disabled={busy} onChange={() => update(key, !draft[key])} />
          </div>)}
          {user.role !== "ADMIN" && <div className="mt-5">{controls}</div>}
        </section>}
        {tab === "appearance" && <section className={`${styles.section} ${styles.appearanceSection}`}>
          <h2>Appearance</h2>
          <div className={styles.grid}>
          <div className={styles.appearance}><label className={styles.field} htmlFor="settings-theme">Color theme</label>
            <SelectField id="settings-theme" label="Color theme" value={draft.theme} disabled={busy}
              onChange={value => update("theme", value as AccountSettings["theme"])}
              options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }]} />
          </div>
          <div className={styles.appearance}><label className={styles.field} htmlFor="settings-text-size">Text size</label>
            <SelectField id="settings-text-size" label="Text size" value={draft.textSize} disabled={busy}
              onChange={value => update("textSize", value as AccountSettings["textSize"])}
              options={[{ value: "standard", label: "Standard" }, { value: "large", label: "Larger" }]} />
          </div>
          </div>
          <div className={styles.row}><div className={styles.detail}><strong>Reduce animations</strong></div>
            <Toggle label="Reduce animations" checked={draft.reducedMotion} disabled={busy} onChange={() => update("reducedMotion", !draft.reducedMotion)} /></div>
          {controls}
        </section>}
      </div>
    </section>
    <FormDialog open={passwordConfirm} onClose={() => { if (!busy) setPasswordConfirm(false); }} labelledBy="password-confirm-title">
      <div className="space-y-4 p-5">
        <h2 id="password-confirm-title" className="text-lg font-bold text-forest-900">Change your password?</h2>
        <p className="text-sm text-ink">Are you sure you want to change your password? You will stay signed in here. This device will stay remembered if it was already trusted. Other sessions will be signed out, and other remembered devices will require email verification next time.</p>
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" autoFocus className="btn-outline btn-sm" onClick={() => setPasswordConfirm(false)}>Cancel</button>
          <button type="button" disabled={busy || passwordWait > 0} onClick={confirmPasswordChange}
            className="btn-primary btn-sm relative isolate overflow-hidden">
            {passwordWait > 0 && <span aria-hidden="true" className={`absolute inset-0 -z-10 ${progress.fill}`} />}
            <span>{passwordWait > 0 ? `Confirm (${passwordWait}s)` : "Confirm"}</span>
          </button>
        </div>
      </div>
    </FormDialog>
    <dialog ref={confirmation} className={styles.confirm} aria-labelledby="settings-confirm-title" onCancel={() => setConfirm(null)}>
      {confirm && <><h2 id="settings-confirm-title">{confirm.title}</h2><p>{confirm.body}</p><div className={styles.actions}>
        <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
        <button type="button" className="btn-primary btn-sm relative isolate overflow-hidden" disabled={busy || (confirm.payload.action === "forgetDevice" && securityWait > 0)} onClick={securityAction}>
          {confirm.payload.action === "forgetDevice" && securityWait > 0 && <span aria-hidden="true" className={`absolute inset-0 -z-10 ${progress.fill}`} />}
          <span>{busy ? "Updating…" : confirm.payload.action === "forgetDevice" && securityWait > 0 ? `Confirm (${securityWait}s)` : "Confirm"}</span>
        </button>
      </div></>}
    </dialog>
  </div>;
}
