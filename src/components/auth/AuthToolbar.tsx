import Link from "next/link";
import Icon from "@/components/ui/Icon";
import styles from "./AuthLayout.module.css";

export default function AuthToolbar() {
  return <div className={styles.toolbar}>
    <Link href="/" className={styles.backHome}><Icon name="arrow_back" />Back to home</Link>
    <div className="flex flex-wrap gap-x-4">
      <Link href="/privacy" className="inline-flex min-h-11 items-center text-sm font-semibold text-forest-800 underline underline-offset-4">Privacy Policy</Link>
      <Link href="/terms" className="inline-flex min-h-11 items-center text-sm font-semibold text-forest-800 underline underline-offset-4">Terms of Service</Link>
    </div>
  </div>;
}
