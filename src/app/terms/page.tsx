import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";

export const metadata: Metadata = { title: "Terms of Service | CVSU LMS", description: "Account responsibilities and acceptable use of the CVSU LMS academic project." };

export default function TermsPage() {
  return <div className="flex h-dvh min-w-0 flex-col overflow-hidden bg-mint-50/40">
    <header className="shrink-0 border-b border-mint-100 bg-white"><div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6"><Logo /><Link href="/" className="btn-outline btn-sm">Back to home</Link></div></header>
    <main id="main-content" aria-label="Terms of Service" tabIndex={0} className="hide-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-6 sm:px-6 sm:py-10">
      <article className="card mx-auto max-w-4xl space-y-7 break-words p-5 text-base leading-relaxed text-ink sm:p-8 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-forest-900 [&_a]:font-semibold [&_a]:text-forest-800 [&_a]:underline [&_a]:underline-offset-4">
        <div><h1 className="dash-title">Terms of Service</h1><p className="mt-2 text-sm text-ink-soft">Version: November 17, 2026</p></div>
        <p>These terms describe account responsibilities and acceptable use of the CVSU LMS academic project. Review them before creating an account. Our <Link href="/privacy">Privacy Policy</Link> explains how information is handled.</p>
        <section><h2>Your account</h2><p>Use your own official school email and accurate account details, including your student ID when required. Keep your password and verification codes private. Do not share accounts or impersonate another person. Teacher accounts may require administrator approval.</p></section>
        <section><h2>Acceptable use</h2><p>Use the LMS for authorized learning, teaching, and class administration. Do not harass others, upload harmful or unlawful content, submit malicious files, attempt to access another account, bypass security controls, or disrupt the service. Follow your school&apos;s academic integrity and conduct rules.</p></section>
        <section><h2>Coursework and uploaded content</h2><p>Upload only content you have permission to share. You retain your rights to your original work. Uploading or posting content allows the LMS and authorized class participants or administrators to store, display, and use it as needed for coursework, feedback, grading, and operating the service. Shared class content and class rosters are visible according to account permissions.</p></section>
        <section><h2>Assignments and grades</h2><p>Follow the instructions and deadlines set by your teacher. Submission access can close at the due time. Check that your submission appears in the LMS and contact your teacher if you encounter a problem. Teachers manage assignment details, feedback, and grades. This academic project does not replace official school records or policies.</p></section>
        <section><h2>Access and moderation</h2><p>Teachers manage membership and content in their classes. Administrators manage accounts and may restrict access or remove content to address misuse, security concerns, or school requirements. Contact the project administrator if you believe a restriction or removal is incorrect.</p></section>
        <section><h2>Availability and your files</h2><p>Maintenance, connection problems, or service-provider interruptions may affect access. Keep copies of important coursework and report problems promptly. The project cannot promise uninterrupted availability.</p></section>
        <section><h2>Changes to these terms</h2><p>The version date identifies these terms. New registrations record the version accepted when the account is created. Future changes will be published here with a new version date. Contact the project administrator if you have questions about a change.</p></section>
        <section><h2>Questions or concerns</h2><p>Contact the LMS project administrator at <a href="mailto:johnlester.oppus@cvsu.edu.ph">johnlester.oppus@cvsu.edu.ph</a> about these terms or account access. For class instructions or grading concerns, contact your teacher.</p></section>
      </article>
    </main>
  </div>;
}
