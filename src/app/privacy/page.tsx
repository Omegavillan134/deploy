import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "Privacy Policy | CVSU LMS",
  description: "How the CVSU LMS academic project collects, uses, protects, and shares personal data under the Philippine Data Privacy Act of 2012.",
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
      <article className="card mx-auto max-w-4xl space-y-7 break-words p-5 text-base leading-relaxed text-ink sm:p-8 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-forest-900 [&_h3]:mb-1 [&_h3]:mt-3 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-forest-900 [&_a]:font-semibold [&_a]:text-forest-800 [&_a]:underline [&_a]:underline-offset-4">
        <div>
          <h1 className="dash-title">Privacy Policy</h1>
          <p className="mt-2 text-sm text-ink-soft">Last updated: November 17, 2026</p>
        </div>

        <p>This Privacy Policy explains how the CVSU LMS academic project (“LMS”, “we”, “our”) collects, uses, stores, shares, and protects personal data when you create an account, use a class, or access this website. This notice is provided in accordance with Republic Act No. 10173, the Data Privacy Act of 2012 (DPA), its Implementing Rules and Regulations, and applicable issuances of the National Privacy Commission (NPC).</p>

        <section>
          <h2>1. Personal Information Controller</h2>
          <p>For purposes of the DPA, the Personal Information Controller for this LMS is the CVSU LMS project administration (academic project).</p>
          <p className="mt-3"><span className="font-semibold text-ink">Contact:</span> CVSU LMS Project Administrator<br /><span className="font-semibold text-ink">Email:</span> <a href="mailto:johnlester.oppus@cvsu.edu.ph">johnlester.oppus@cvsu.edu.ph</a></p>
        </section>

        <section>
          <h2>2. Personal Data We Collect</h2>
          <p>We collect personal data needed to operate the LMS, manage accounts, and support classes.</p>
          <h3>Account and identity information</h3>
          <ul className="list-disc space-y-2 pl-5">
            <li>Name, official school email address, role (student, teacher, or administrator), password in protected/hashed form, student number when applicable, account approval status, and account preferences.</li>
            <li>Records of the Terms of Service and Privacy Policy versions you accepted during registration.</li>
          </ul>
          <h3>Coursework and academic information</h3>
          <ul className="list-disc space-y-2 pl-5">
            <li>Class membership, announcements, materials, assignments, submissions, uploaded files/attachments, grades, feedback, calendar events, and coursework notifications.</li>
          </ul>
        </section>

        <section>
          <h2>3. How We Collect Personal Data</h2>
          <p>We collect personal data when you register, sign in, verify your email, reset your password, update settings, join or manage classes, submit coursework, upload files, or contact the administrator. Some technical and security data is collected automatically through normal system operation, such as session cookies and security logs.</p>
        </section>

        <section>
          <h2>4. Why We Process Personal Data (Purpose and Legal Basis)</h2>
          <p>We process personal data for legitimate and lawful purposes under the DPA, including:</p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li><span className="font-semibold text-ink">Account and access management:</span> to create and verify accounts, authenticate users, manage teacher approvals, and prevent unauthorized access.</li>
            <li><span className="font-semibold text-ink">LMS operations:</span> to provide classes, coursework, submissions, grading, feedback, notifications, calendar features, and user preferences.</li>
            <li><span className="font-semibold text-ink">Security and abuse prevention:</span> to protect accounts and the service, detect misuse, investigate incidents, and maintain system integrity.</li>
            <li><span className="font-semibold text-ink">Communication:</span> to send account verification, password reset, and service-related messages.</li>
            <li><span className="font-semibold text-ink">Administration and compliance:</span> to respond to requests, keep appropriate records, enforce school/project rules, and comply with legal obligations or lawful orders.</li>
          </ul>
          <p className="mt-3">Where applicable, processing is based on one or more DPA criteria, such as your consent; processing necessary to provide a service you requested; compliance with a legal obligation; or the legitimate interests of the LMS/project administration, balanced against your rights and freedoms (RA 10173, Section 12).</p>
        </section>

        <section>
          <h2>5. Who Can Access or Receive Personal Data</h2>
          <p>We do not sell your personal data. Personal data is accessed or disclosed only as needed:</p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li><span className="font-semibold text-ink">Authorized LMS users:</span> information is shown according to role and permissions. Teachers can access coursework and submissions in their classes, class members can see shared class content and class rosters, and administrators manage accounts and review security/activity records.</li>
            <li><span className="font-semibold text-ink">Service providers:</span> providers that help host the LMS, store data, or deliver account messages may process information needed to perform those services, subject to confidentiality and data-protection obligations.</li>
            <li><span className="font-semibold text-ink">School authorities or lawful recipients:</span> information may be disclosed for legitimate academic administration, security, policy enforcement, or when required by law, regulation, or valid legal process.</li>
          </ul>
          <p className="mt-3">Some service providers may process data outside the Philippines. When this happens, we take reasonable steps to ensure appropriate data protection consistent with the DPA.</p>
        </section>

        <section>
          <h2>6. Data Retention</h2>
          <p>We keep personal data only as long as necessary for the purposes described in this policy.</p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>Account, class, coursework, and grade records are retained while needed for academic or administrative purposes, or until removed through authorized application/administrator processes.</li>
            <li>Security, session, audit, and verification records are retained for a reasonable period needed for security, troubleshooting, accountability, and abuse prevention; some records may remain for a limited period after expiry.</li>
            <li>Temporary verification and password-reset codes expire after a short period.</li>
          </ul>
          <p className="mt-3">When personal data is no longer needed, it will be deleted, anonymized, or securely disposed of, subject to applicable school or legal requirements.</p>
        </section>

        <section>
          <h2>7. How We Protect Personal Data</h2>
          <p>We implement reasonable and appropriate organizational, physical, and technical measures to protect personal data, including protected/hashed password storage, role-based access controls, session and authentication controls, security logging, controlled administrative access, and secure connections where supported (HTTPS in production). No method of transmission or storage is completely secure, but we work to protect personal data against unauthorized access, disclosure, alteration, or loss.</p>
          <p className="mt-3">When enabled, the LMS may use the Pwned Passwords service to check whether a password appears in known data breaches without sending the password itself.</p>
        </section>

        <section id="cookies">
          <h2>8. Cookies and Browser Storage</h2>
          <p>We use cookies and browser storage that are necessary for the LMS to function and remain secure:</p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li><span className="font-semibold text-ink">Session/authentication cookies:</span> to keep you signed in securely.</li>
            <li><span className="font-semibold text-ink">Security cookies:</span> to help protect the service against abuse.</li>
            <li><span className="font-semibold text-ink">Browser storage/preferences:</span> to remember settings such as appearance and cookie-notice choices.</li>
          </ul>
          <p className="mt-3">You can manage remembered devices in Settings. If you disable cookies or clear browser data, some LMS features may not work properly and you may need to sign in again.</p>
        </section>

        <section>
          <h2>9. Your Rights as a Data Subject</h2>
          <p>Subject to the conditions and exceptions under the DPA, you have the right to:</p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>Be informed whether personal data pertaining to you is being, has been, or shall be processed;</li>
            <li>Reasonable access to your personal data;</li>
            <li>Object to the processing of your personal data, including processing for direct marketing, automated processing, or profiling where applicable;</li>
            <li>Dispute and have corrected inaccurate or incomplete personal data;</li>
            <li>Suspend, withdraw, or order the blocking, removal, or destruction of personal data when warranted by law;</li>
            <li>Data portability, where applicable;</li>
            <li>Indemnification for damages sustained due to inaccurate, incomplete, outdated, false, unlawfully obtained, or unauthorized use of personal data; and</li>
            <li>File a complaint before the National Privacy Commission.</li>
          </ul>
          <p className="mt-3">Where processing is based on consent, you may withdraw consent at any time, without affecting the lawfulness of processing before withdrawal.</p>
        </section>

        <section>
          <h2>10. How to Exercise Your Rights</h2>
          <p>To request access, correction, deletion/blocking, or to raise a privacy concern, email <a href="mailto:johnlester.oppus@cvsu.edu.ph">johnlester.oppus@cvsu.edu.ph</a> with the subject line “CVSU LMS Privacy Request – [Your Name]”. Include your registered name, email address, role, and a clear description of your request.</p>
          <p className="mt-3">We may need to verify your identity before acting on a request. We will respond within a reasonable period as required by the DPA and NPC rules. Some requests may be limited by legal, academic, security, or recordkeeping requirements.</p>
        </section>

        <section>
          <h2>11. Changes to This Policy</h2>
          <p>This Privacy Policy may be updated when LMS features, data practices, or legal requirements change. The updated version will be posted on this page with a new “Last updated” date. New registrations record the Privacy Policy version accepted at the time of account creation.</p>
        </section>

        <section>
          <h2>12. National Privacy Commission</h2>
          <p>If you believe your data privacy rights have been violated, you may contact the National Privacy Commission (NPC):</p>
          <p className="mt-3">Website: <a href="https://privacy.gov.ph" target="_blank" rel="noopener noreferrer">https://privacy.gov.ph</a><br />Email: <a href="mailto:info@privacy.gov.ph">info@privacy.gov.ph</a> / <a href="mailto:complaints@privacy.gov.ph">complaints@privacy.gov.ph</a></p>
        </section>
      </article>
    </main>
  </div>;
}
