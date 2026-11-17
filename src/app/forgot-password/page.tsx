import ForgotPasswordCard from "@/components/auth/ForgotPasswordCard";
import styles from "@/components/auth/AuthLayout.module.css";

export const metadata = {
  title: "Forgot password - CVSU LMS",
};

export default function ForgotPasswordPage() {
  return (
      <main className={`${styles.page} hero-wash`}>
        <ForgotPasswordCard />
      </main>
  );
}
