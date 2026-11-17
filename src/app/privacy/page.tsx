import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "Privacy Policy | CVSU LMS",
  description: "How the CVSU LMS academic project uses account, coursework, and security information.",
};

export default function PrivacyPage() {
  return <div className="flex h-dvh min-w-0 flex-col overflow-hidden bg-mint-50/40">
    <header className="shrink-0 border-b border-mint-100 bg-white">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Logo />
        <Link href="/" className="btn-outline btn-sm">Back to home</Link>
      </div>
    </header>
    <main id="main-content" aria-label="Privacy Policy" tabIndex={0} className="hide-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-6 sm:px-6 sm:py-10">
      <article className="card mx-auto max-w-4xl space-y-7 break-words p-5 text-base leading-relaxed text-ink sm:p-8 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-forest-900 [&_a]:font-semibold [&_a]:text-forest-800 [&_a]:underline [&_a]:underline-offset-4">
        <div><h1 className="dash-title">Privacy Policy</h1><p className="mt-2 text-sm text-ink-soft">Last updated: November 17, 2026</p></div>
        <p>This notice explains how the CVSU LMS academic project handles information when you create an account, use a class, or access this website. The project administrators manage the information described here. New registrations also record when you accepted the Terms of Service and which Terms and Privacy Policy versions you reviewed.</p>
        <section><h2>Information used by the LMS</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>Account information: your name, email address, role, student ID when applicable, approval status, and account preferences.</li>
            <li>Coursework: class membership, announcements, assignments, materials, submissions, uploaded files, grades, and feedback.</li>
            <li>Security information: sign-in attempts, IP addresses, browser and device information, sessions, remembered-device status, verification records, and administrative activity.</li>
          </ul>
        </section>
        <section><h2>Why this information is used</h2><p>The LMS uses this information to verify accounts, provide classes and coursework, show grades and notifications, deliver account verification and recovery messages, apply your preferences, and protect accounts against abuse. Your password is protected and is not shown to administrators.</p></section>
        <section><h2>Who can access information</h2><p>Information is shown according to account permissions. Teachers can access coursework and submissions in their classes. Class members can see shared class content and the class roster. Administrators manage accounts and review security and activity records. Avoid including unnecessary personal information in shared content or uploaded files.</p></section>
        <section id="cloudflare-turnstile"><h2>Cloudflare Turnstile</h2>
          <p>This website uses Cloudflare Turnstile to distinguish human visitors from automated traffic and help protect sign-in, registration, and account recovery. The check may run invisibly in your browser. Cloudflare processes technical signals, including IP address, browser and connection information, and the site being visited, for this security check.</p>
          <p className="mt-3">For details about Cloudflare&apos;s processing, see the <a href="https://www.cloudflare.com/turnstile-privacy-policy/" target="_blank" rel="noopener noreferrer">Cloudflare Turnstile Privacy Addendum</a> and <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">Cloudflare Privacy Policy</a>.</p>
        </section>
        <section><h2>Service providers</h2><p>External service providers help host the LMS, store information, deliver account messages, and protect against automated abuse. They process information needed for these services and may process it outside the Philippines.</p>
          <p className="mt-3">When enabled, we use the Pwned Passwords service to check whether a password appears in known data breaches without sending the password itself.</p>
        </section>
        <section id="cookies"><h2>Cookies and browser storage</h2><p>We use cookies to keep you signed in and help protect your account. Browser storage remembers your preferences and cookie-notice choice. You can manage remembered devices in Settings. If you clear your browser data, you may need to sign in and verify your device again.</p></section>
        <section><h2>Retention and account requests</h2><p>Account, coursework, and security records remain in the system until removed through the applicable application controls or administrator processes. Some security records may remain stored after they expire. Retention periods vary by record type.</p>
          <p className="mt-3">You can review your profile, change supported preferences, and manage sessions and remembered devices in Settings. For access, correction, deletion, or other privacy requests, email the LMS project administrator at <a href="mailto:johnlester.oppus@cvsu.edu.ph">johnlester.oppus@cvsu.edu.ph</a>. The administrator may need to verify your identity and consider coursework retention requirements before fulfilling a request.</p>
        </section>
        <section><h2>Updates and questions</h2><p>This notice may change when the LMS&apos;s data practices change. The date at the top identifies the latest version. For questions about this notice or your information, contact <a href="mailto:johnlester.oppus@cvsu.edu.ph">johnlester.oppus@cvsu.edu.ph</a>.</p></section>
      </article>
    </main>
  </div>;
}
