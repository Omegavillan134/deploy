import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import HomeMakeover from "@/components/home/HomeMakeover";
import styles from "@/components/home/HomeMakeover.module.css";


export default function HomePage() {
  return (
    <>
      <a href="#main-content" className={styles.skipLink}>Skip to main content</a>
      <Navbar />
      <HomeMakeover />
      <Footer />
    </>
  );
}
