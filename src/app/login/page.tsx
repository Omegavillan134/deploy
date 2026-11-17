import LoginCard from "@/components/auth/LoginCard";
import styles from "@/components/auth/AuthLayout.module.css";

export default function LoginPage() {
  return (
    <main className={`${styles.page} hero-wash`}>
      <LoginCard />
    </main>
  );
}
