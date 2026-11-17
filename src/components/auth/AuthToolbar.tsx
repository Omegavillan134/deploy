import Link from "next/link";
import Icon from "@/components/ui/Icon";
import styles from "./AuthLayout.module.css";

export default function AuthToolbar() {
  return <div className={styles.toolbar}>
    <Link href="/" className={styles.backHome}><Icon name="arrow_back" />Back to home</Link>
  </div>;
}
