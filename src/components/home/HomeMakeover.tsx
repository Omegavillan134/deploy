import Icon from "@/components/ui/Icon";
import styles from "./HomeMakeover.module.css";

const tools = [
  { number: "01", icon: "school", title: "A place for every class", text: "Keep announcements, assignments, materials, and classmates together. Join with a class code and get straight to your coursework." },
  { number: "02", icon: "assignment", title: "From assigned to submitted", text: "See what needs your attention, attach your files, and hand in your work. Teachers can review submissions and return work for revision." },
  { number: "03", icon: "calendar_month", title: "Stay ahead of the next deadline", text: "Find assignment due dates, class events, and holidays in your calendar. Notifications keep class updates within reach." },
  { number: "04", icon: "grading", title: "Know how you’re doing", text: "View grades and teacher feedback in one place, so you know what went well and what to work on next." },
];

export default function HomeMakeover() {
  return (
    <main id="main-content" tabIndex={-1} className={styles.home}>
      <section id="home" className={`${styles.hero} hero-wash`} aria-labelledby="home-title">
        <div className={styles.heroInner}>
          <div className={styles.intro}>
            <p className={styles.eyebrow}><span aria-hidden="true" />Cavite State University Learning Management System</p>
            <h1 id="home-title">Your Classes. Your Work.<br /><span>Your Grades.</span></h1>
            <p className={styles.description}>CVSU LMS helps students and teachers manage classes, submit coursework, share materials, and track progress in one place.</p>
            <div className={styles.actions}>
              <a href="/register" className={`${styles.primary} btn-primary`}>Get Started<Icon name="arrow_forward" /></a>
              <a href="#features" className={`${styles.secondary} btn-outline bg-white`}>Explore Features<Icon name="expand_more" /></a>
            </div>
            <div className={styles.heroNote}><Icon name="school" /><span>Built for students. Made for teaching.</span></div>
          </div>

          <div className={styles.workspaceScene} aria-label="Example of organized classes and coursework">
            <div className={styles.sceneCaption}><span>YOUR LEARNING, ORGANIZED</span><span aria-hidden="true">↗</span></div>
            <div className={`${styles.workspace} card`}>
              <div className={styles.workspaceHeading}><span className={styles.miniLogo}><Icon name="school" />CVSU LMS</span><span className={styles.avatar} aria-hidden="true">JD</span></div>
              <div className={styles.workspaceBody}>
                <div className={styles.workspaceTitle}><div><span className={styles.smallLabel}>A little focus goes a long way.</span><h2>Your learning space</h2></div><Icon name="dashboard" /></div>
                <div className={styles.classTiles}>
                  <div className={styles.classTile}><span className={styles.courseIcon}><Icon name="school" /></span><span className={styles.smallLabel}>COSC 75</span><strong>Software<br />Engineering</strong><span className={styles.courseMeta}>Assignments · Materials</span></div>
                  <div className={`${styles.classTile} ${styles.warmTile}`}><span className={styles.courseIcon}><Icon name="description" /></span><span className={styles.smallLabel}>HIS 102</span><strong>Readings in<br />Philippine History</strong><span className={styles.courseMeta}>Announcements · People</span></div>
                </div>
                <div className={styles.taskHeading}><h3>A clear next step</h3><span>Classwork</span></div>
                <div className={styles.task}><span className={styles.taskIcon}><Icon name="assignment" /></span><div><strong>Requirements analysis</strong><span>Software Engineering</span></div><span className={styles.status}>Assigned</span></div>
                <div className={styles.task}><span className={styles.taskIcon}><Icon name="check_circle" /></span><div><strong>Reflection paper</strong><span>Readings in Philippine History</span></div><span className={`${styles.status} ${styles.complete}`}>Submitted</span></div>
              </div>
            </div>
            <div className={styles.sceneFoot}><span className={styles.line} /><span>One place to pick up where you left off.</span></div>
          </div>
        </div>
        <div className={styles.topics}><span>CLASSES</span><span aria-hidden="true">/</span><span>COURSEWORK</span><span aria-hidden="true">/</span><span>CALENDAR</span><span aria-hidden="true">/</span><span>FEEDBACK</span></div>
      </section>

      <section id="about" className={styles.about} aria-labelledby="about-title">
        <div className={styles.aboutTitle}><p className={styles.eyebrow}>ABOUT CVSU LMS</p><h2 id="about-title">Everything About Your Classes,<br /><span>In One Place.</span></h2></div>
        <div className={styles.aboutText}><p>CVSU LMS gives students and teachers one place to manage classes, coursework, grades, and learning materials.</p><p>Find your materials, follow class updates, submit your work, and see feedback without jumping between different places.</p><a href="/register" className={styles.textLink}>Create your account<Icon name="arrow_forward" /></a></div>
      </section>

      <section id="features" className={styles.features} aria-labelledby="features-title">
        <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>SYSTEM FEATURES</p><h2 id="features-title">Everything You Need In Your Classes.</h2></div><p>Simple tools for the work<br className={styles.desktopBreak} /> that happens every day.</p></div>
        <div className={styles.toolGrid}>{tools.map(tool => <article key={tool.number} className={`${styles.tool} card`}><div className={styles.toolTop}><span>{tool.number}</span><Icon name={tool.icon} /></div><h3>{tool.title}</h3><p>{tool.text}</p></article>)}</div>
      </section>

      <section className={styles.join} aria-labelledby="join-title"><div><p className={styles.joinEyebrow}>GET STARTED WITH CVSU LMS</p><h2 id="join-title">Ready for your next class?</h2><p>Sign in to your classes, or create an account to get started.</p></div><div className={styles.joinActions}><a href="/register" className={styles.joinButton}>Create an account<Icon name="arrow_forward" /></a><a href="/login" className={styles.joinLogin}>Already have an account? Log in</a></div></section>
    </main>
  );
}
