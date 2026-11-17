import Link from "next/link";
import Logo from "./Logo";
import { CookieNoticeButton } from "./CookieNotice";

export default function Footer() {
  return (
    <footer className="bg-mint-50 border-t border-mint-100 mt-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 flex flex-col sm:flex-row sm:flex-wrap items-center justify-between gap-6">
        <Logo />
        <p className="text-sm text-ink-soft text-center leading-relaxed">
          © 2026 CVSU LMS · Cavite State University – Carmona Campus · Academic Project
        </p>
        <div className="flex flex-wrap items-center justify-center gap-5 text-base font-medium text-ink-soft">
          <Link href="/terms" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-forest-800">Terms of Service</Link>
          <CookieNoticeButton />
          <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-forest-800">
            Privacy Policy
          </Link>
          <Link href="/#about" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-forest-800">
            About
          </Link>
          <Link href="/#features" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-forest-800">
            Features
          </Link>
          <Link href="/login" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-forest-800">
            Log in
          </Link>
        </div>
      </div>
    </footer>
  );
}
