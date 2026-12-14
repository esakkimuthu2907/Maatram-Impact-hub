import React from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, BookOpen, Sprout, Feather, Users, School, MessagesSquare, Gift,
  Compass, Building2, PartyPopper, HeartHandshake, TreePine, Code2, BookMarked,
  GraduationCap, Brain, Mic, Package, ClipboardCheck, UserCheck,
} from "lucide-react";
import styles from "./Dashboard.module.css";

/* Maatram initiatives: [category, title, short description] */
const OPPORTUNITIES = [
  ["Maatram Core", "Karpom Karpippom",
    "Free online tutoring for economically disadvantaged Class 12 students, with tests, career guidance and mentoring."],
  ["Skill Development", "Mentoring & Skill Development",
    "Build life skills, communication and confidence through sessions on leadership, goal setting and career growth."],
  ["Special Project", "Siragugal",
    "Help students find their strengths through learning activities, one-to-one guidance and encouragement."],
  ["Sangamam", "Sangamam",
    "Our annual leadership conference, where inspiring speakers motivate students from diverse academic backgrounds."],
  ["School Visit", "School Visit",
    "Guide government and aided school students on higher education and career opportunities."],
  ["Skill Development", "Mock Interview",
    "Practise real placement interviews to sharpen technical knowledge, communication and confidence."],
  ["Special Project", "Santa Kids",
    "Children from two schools become little Santas and fulfil each other’s wishes, sharing the joy of giving."],
  ["Skill Development", "Leadership Camp",
    "Equips alumni with leadership, social responsibility and the skills to balance personal and professional growth."],
  ["Maatram Core", "College Visit",
    "Our team and alumni visit colleges to motivate students and help with academic and personal difficulties."],
  ["Maatram Core", "Freshers Day",
    "Welcomes new students into the Maatram family with fun activities, alumni interactions and motivation."],
  ["Maatram Core", "Immersion Program",
    "Introduces first-year students to the Maatram community, its values and opportunities."],
  ["Special Project", "Palm Tree Plantation",
    "Plant and protect palm trees to preserve natural resources and build a greener future."],
  ["Skill Development", "HackForge",
    "A hackathon for Maatram students to collaborate and solve real-world challenges with innovative ideas."],
  ["Maatram Core", "Kadhaipomma",
    "Encourages the habit of reading through book discussions, knowledge sharing and exchanging ideas."],
].map(([category, title, description]) => ({ category, title, description }));

/* Opportunities that are not in the PDF */
const OTHERS = [
  ["Teaching & Mentoring", "Teaching & Community Support",
    "Give a few hours to classroom sessions and local community programmes where your skills make a real difference."],
  ["Teaching & Mentoring", "Aptitude",
    "Lead training sessions on logical reasoning, maths and problem solving so students feel ready for tests."],
  ["Careers & Skills", "Anchor Workshop",
    "Coach students in stage presence, public speaking and hosting events through hands-on practice."],
  ["Community & Environment", "Joy of Giving",
    "Collect and share clothes, food and essentials with families who need them, and spread a little happiness."],
  ["Admissions", "Student Verification",
    "Check student applications carefully so that scholarships and support reach those who deserve them."],
  ["Admissions", "Admission Panel Interviews",
    "Sit on an interview panel, speak with applicants and help select the next batch of Maatram students."],
].map(([category, title, description]) => ({ category, title, description }));

/* Icons in the same order as OPPORTUNITIES */
const ICONS = [BookOpen, Sprout, Feather, Users, School, MessagesSquare, Gift,
  Compass, Building2, PartyPopper, HeartHandshake, TreePine, Code2, BookMarked,
  GraduationCap, Brain, Mic, Package, ClipboardCheck, UserCheck];

/* Highlights taken from the PDF */
const STATS = {
  "Karpom Karpippom": "272 students supported since 2020",
  "School Visit": "20,000 students reached",
  "Santa Kids": "900+ kids participated",
};

const initiativeCss = `
article.mi-card{--accent:#ffce1b;position:relative;overflow:hidden;border-top-color:var(--accent);background:#fff}
article.mi-card:hover{border-top-color:var(--accent);box-shadow:0 18px 36px color-mix(in srgb,var(--accent) 35%,transparent)}
article.mi-card p{text-align:left;hyphens:manual}
.mi-icon{width:52px;height:52px;display:grid;place-items:center;border-radius:16px;background:#111;color:#ffce1b}
.mi-tag{padding:5px 12px;border-radius:999px;background:#fff;border:1.5px solid var(--accent);color:#111;font-size:12px;font-weight:700}
.mi-stat{align-self:flex-start;margin-top:14px;padding:7px 12px;border-radius:10px;background:#fff8dc;font-size:13px;font-weight:800}
`;

export default function Dashboard() {
  const navigate = useNavigate();
  const goLogin = (loginType) => navigate("/login", { state: { loginType } });

  return (
    <div className={styles.page}>
      {/* ===== Top bar ===== */}
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <img
            src="/maatram-logo.png" /* file lives in frontend/public/ */
            alt="Maatram Foundation"
            className={styles.logoImg}
          />
        </div>

        <div className={styles.topActions}>
          <button type="button" className={styles.btnSolid} onClick={() => goLogin("volunteer")}>
            Volunteer Sign in <ArrowRight size={16} />
          </button>
        </div>
      </header>

      {/* ===== Intro banner ===== */}
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <h1>Volunteering Opportunities</h1>
          <p>
            Pick a programme that matches your interest, give a little of your
            time and help students and communities grow.
          </p>
        </div>
      </section>

      {/* ===== Cards ===== */}
      <main className={styles.main}>
        <style>{initiativeCss}</style>

        <div className={styles.grid}>
          {[...OPPORTUNITIES, ...OTHERS].map((item, i) => {
            const Icon = ICONS[i];
            return (
              <article
                className={`${styles.card} mi-card`}
                key={item.title}
              >
                <div className={styles.cardTop}>
                  <span className="mi-icon"><Icon size={26} aria-hidden="true" /></span>
                  <span className="mi-tag">{item.category}</span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                {STATS[item.title] && <span className="mi-stat">{STATS[item.title]}</span>}
                <button type="button" className={styles.cardLink} onClick={() => goLogin("volunteer")}>
                  Join as volunteer <ArrowRight size={15} />
                </button>
              </article>
            );
          })}
        </div>
      </main>

      <footer className={styles.footer}>
        © {new Date().getFullYear()} Maatram Impact Hub
      </footer>
    </div>
  );
}