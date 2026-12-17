// frontend/src/pages/hackathon/HackathonPublicPage.jsx
import React, { useEffect, useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Rocket, Calendar, Award, ShieldCheck, Search, ExternalLink,
  CheckCircle2, Mail, Phone, MapPin, Megaphone, HelpCircle, Users, Layers, ArrowRight, X,
} from "lucide-react";
import MaatramLogo from "../../components/common/MaatramLogo";
import { hackathonAPI } from "../../api/hackathonAPI";
import { useApp } from "../../context/AppContext";
import HackathonProblemBook from "./HackathonProblemBook";
import "./Hackathon.css";

const PROCESS_STEPS = [
  "1. Student Registration",
  "2. Team Creation (MHT-2026-XXXX)",
  "3. Phase 1 Idea Submission",
  "4. Availability Slot Booking",
  "5. Phase 1 Evaluation & Shortlist",
  "6. Phase 2 Project Submission",
  "7. Mentor/Evaluator Meeting",
  "8. Final Evaluation & Certificates",
];

const FAQS = [
  {
    q: "Who can participate in MAATRAM HACKATHON?",
    a: "All registered undergraduate students across partner colleges. Teams must meet the configured team-size rules (default 2–6 members).",
  },
  {
    q: "How do I get my Team ID?",
    a: "Once the Team Leader creates a team in the Hackathon Portal, a unique permanent Team ID (e.g., MHT-2026-0001) is automatically generated.",
  },
  {
    q: "Can a student join more than one team?",
    a: "No. Each student can belong to only one team per hackathon edition to ensure fair evaluation.",
  },
  {
    q: "How does Phase 2 unlock?",
    a: "Phase 2 is strictly unlocked by the backend only after the Admin publishes Phase 1 results and marks your team as Selected.",
  },
];

export default function HackathonPublicPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useApp();
  const [section, setSection] = useState("home");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [domainFilter, setDomainFilter] = useState("All");
  const [catFilter, setCatFilter] = useState("All");
  const [selectedProblem, setSelectedProblem] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await hackathonAPI.getPublicData();
        if (res?.data) setData(res.data);
      } catch (err) {
        console.error("Failed to load hackathon public data:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const settings = data?.settings || {};
  const problems = data?.problemStatements || [];
  const announcements = data?.announcements || [];
  const domains = ["All", ...new Set(problems.map((p) => p.domain))];
  const categories = ["All", ...new Set(problems.map((p) => p.category))];

  const filteredProblems = useMemo(() => {
    return problems.filter((p) => {
      if (domainFilter !== "All" && p.domain !== domainFilter) return false;
      if (catFilter !== "All" && p.category !== catFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.problemCode.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [problems, domainFilter, catFilter, search]);

  const fmtDate = (iso) => {
    if (!iso) return "TBA";
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };

  return (
    <div style={{ minHeight: "100vh", background: "#F3F4F6", color: "#222222" }}>
      {/* Public Top Navigation */}
      <header className="mh-pub-nav">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <MaatramLogo size="sm" showTagline={false} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, color: "#171717", letterSpacing: "0.02em" }}>
              MAATRAM HACKFORGE
            </div>
            <div style={{ fontSize: 11, color: "#B45309", fontWeight: 700 }}>
              {settings.edition || "2026–27"}
            </div>
          </div>
        </div>

        <nav className="mh-pub-links">
          {[
            ["home", "Home"],
            ["about", "About"],
            ["problems", "Problem Statements"],
            ["timeline", "Timeline"],
            ["rules", "Rules"],
            ["announcements", "Announcements"],
            ["contact", "Contact"],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`mh-pub-link ${section === k ? "active" : ""}`}
              onClick={() => setSection(k)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {isAuthenticated ? (
            <button className="mh-btn mh-btn-primary" onClick={() => navigate("/hackathon/portal")}>
              Open Hackathon Portal <ArrowRight size={14} />
            </button>
          ) : (
            <>
              <Link to="/hackathon/auth?mode=login" className="mh-btn mh-btn-ghost">
                Student Login
              </Link>
              <Link to="/hackathon/auth?mode=register" className="mh-btn mh-btn-primary">
                {settings.registrationOpen ? "Register Now" : "Registrations Closed"}
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero Section */}
      {section === "home" && (
        <>
          <section className="mh-pub-hero">
            <div style={{ maxWidth: 1200, margin: "0 auto", display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 32, alignItems: "center" }}>
              <div>
                <span className="mh-badge yellow" style={{ marginBottom: 14 }}>
                  {settings.registrationOpen ? "● Registrations Open" : "● Registrations Closed"} · {settings.edition || "MHT-2026"}
                </span>
                <h1 style={{ fontSize: 40, fontWeight: 900, margin: "0 0 10px", color: "#171717", lineHeight: 1.12 }}>
                  MAATRAM HACKFORGE 2026–27
                </h1>
                <p style={{ fontSize: 18, fontWeight: 700, color: "#B45309", margin: "0 0 14px" }}>
                  {settings.tagline || "Innovate. Collaborate. Transform."}
                </p>
                <p style={{ fontSize: 15, color: "#374151", lineHeight: 1.6, margin: "0 0 24px", maxWidth: 620 }}>
                  {settings.heroIntro ||
                    "Centralized national-level institutional innovation platform connecting student teams, mentors, and evaluators from registration to final results."}
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                  {isAuthenticated ? (
                    <button className="mh-btn mh-btn-primary" onClick={() => navigate("/hackathon/portal")}>
                      <Rocket size={16} /> Go to Hackathon Portal
                    </button>
                  ) : (
                    <>
                      <Link to="/hackathon/auth?mode=register" className="mh-btn mh-btn-primary">
                        <Rocket size={16} /> {settings.registrationOpen ? "Register Now" : "Registration Closed"}
                      </Link>
                      <Link to="/hackathon/auth?mode=login" className="mh-btn mh-btn-ghost">
                        Student Login
                      </Link>
                    </>
                  )}
                  <button className="mh-btn mh-btn-dark" style={{ borderColor: "#4B5563" }} onClick={() => setSection("problems")}>
                    <Layers size={16} /> Explore Problem Statements ({problems.length})
                  </button>
                </div>
              </div>

              {/* Dynamic Deadlines & Live Stats Card */}
              <div style={{ background: "#272727", border: "1px solid #3F3F46", borderRadius: 14, padding: 22 }}>
                <h3 style={{ margin: "0 0 14px", color: "#F5C518", fontSize: 15, fontWeight: 800 }}>
                  Key Deadlines & Live Portal Metrics
                </h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                  <div style={{ background: "#171717", padding: 12, borderRadius: 10 }}>
                    <div style={{ fontSize: 11, color: "#9CA3AF" }}>Problem Statements</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: "#FFFFFF" }}>{data?.stats?.totalProblems ?? problems.length}</div>
                  </div>
                  <div style={{ background: "#171717", padding: 12, borderRadius: 10 }}>
                    <div style={{ fontSize: 11, color: "#9CA3AF" }}>Registered Teams</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: "#F5C518" }}>{data?.stats?.totalTeams ?? 0}</div>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 13, color: "#E5E7EB" }}>
                  <div>📅 <b>Registration Closes:</b> {fmtDate(settings.registrationEnd)}</div>
                  <div>📝 <b>Phase 1 Deadline:</b> {fmtDate(settings.phase1Deadline)}</div>
                  <div>🗓️ <b>Slot Selection:</b> {fmtDate(settings.availabilityDeadline)}</div>
                  <div>🚀 <b>Phase 2 Deadline:</b> {fmtDate(settings.phase2Deadline)}</div>
                </div>
              </div>
            </div>
          </section>

          {/* Objectives, Process & Categories Overview */}
          <div className="mh-content">
            <div className="mh-card-grid-3">
              <div className="mh-accent-card yellow">
                <div className="mh-accent-label">About Maatram</div>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Empowering First-Gen Scholars</div>
                <p style={{ margin: 0, fontSize: 13, color: "#6B7280", lineHeight: 1.5 }}>
                  {settings.aboutMaatram}
                </p>
              </div>
              <div className="mh-accent-card blue">
                <div className="mh-accent-label">About The Hackathon</div>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>2-Phase Innovation Lifecycle</div>
                <p style={{ margin: 0, fontSize: 13, color: "#6B7280", lineHeight: 1.5 }}>
                  {settings.aboutHackathon}
                </p>
              </div>
              <div className="mh-accent-card green">
                <div className="mh-accent-label">Eligibility Criteria</div>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Team Size: {settings.minTeamSize || 2}–{settings.maxTeamSize || 6} Members</div>
                <p style={{ margin: 0, fontSize: 13, color: "#6B7280", lineHeight: 1.5 }}>
                  Cross-department: {settings.allowCrossDepartment ? "Allowed" : "Same Dept"} · Cross-college: {settings.allowCrossCollege ? "Allowed" : "Same College"}.
                </p>
              </div>
            </div>

            {/* Process */}
            <div className="mh-card" style={{ marginBottom: 20 }}>
              <h2 style={{ margin: "0 0 14px", fontSize: 18, fontWeight: 800 }}>Hackathon Process</h2>
              <div className="mh-card-grid-4" style={{ marginBottom: 0 }}>
                {PROCESS_STEPS.map((step) => (
                  <div key={step} style={{ background: "#F9FAFB", border: "1px solid #E5E7EB", borderRadius: 10, padding: 12, fontSize: 13, fontWeight: 700 }}>
                    {step}
                  </div>
                ))}
              </div>
            </div>

            {/* FAQ */}
            <div className="mh-card">
              <h2 style={{ margin: "0 0 14px", fontSize: 18, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
                <HelpCircle size={18} color="#F5C518" /> Frequently Asked Questions
              </h2>
              <div className="mh-card-grid-2">
                {FAQS.map((f) => (
                  <div key={f.q} style={{ background: "#F9FAFB", padding: 14, borderRadius: 10, border: "1px solid #E5E7EB" }}>
                    <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{f.q}</div>
                    <div style={{ fontSize: 13, color: "#6B7280", lineHeight: 1.5 }}>{f.a}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Problem Statements Explorer */}
      {section === "problems" && (
        <div className="mh-content">
          <div className="mh-card" style={{ marginBottom: 18 }}>
            <h2 style={{ margin: "0 0 12px", fontSize: 20, fontWeight: 800 }}>Problem Statements ({filteredProblems.length})</h2>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 260px", position: "relative" }}>
                <Search size={15} style={{ position: "absolute", left: 12, top: 11, color: "#6B7280" }} />
                <input
                  className="mh-input"
                  style={{ paddingLeft: 34 }}
                  placeholder="Search by Problem ID or title..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select className="mh-select" style={{ width: 200 }} value={domainFilter} onChange={(e) => setDomainFilter(e.target.value)}>
                {domains.map((d) => <option key={d} value={d}>{d === "All" ? "All Domains" : d}</option>)}
              </select>
              <select className="mh-select" style={{ width: 180 }} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
                {categories.map((c) => <option key={c} value={c}>{c === "All" ? "All Categories" : c}</option>)}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="mh-card">Loading problem statements...</div>
          ) : (
            <HackathonProblemBook
              problems={filteredProblems}
              onSelect={() => navigate(isAuthenticated ? "/hackathon/portal" : "/hackathon/auth?mode=register")}
            />
          )}
        </div>
      )}

      {/* About / Timeline / Rules / Announcements / Contact */}
      {["about", "timeline", "rules", "announcements", "contact"].includes(section) && (
        <div className="mh-content">
          {section === "about" && (
            <div className="mh-card-grid-2">
              <div className="mh-card">
                <h2 style={{ margin: "0 0 10px" }}>About Maatram Foundation</h2>
                <p style={{ color: "#4B5563", lineHeight: 1.6 }}>{settings.aboutMaatram}</p>
              </div>
              <div className="mh-card">
                <h2 style={{ margin: "0 0 10px" }}>About MAATRAM HACKATHON</h2>
                <p style={{ color: "#4B5563", lineHeight: 1.6 }}>{settings.aboutHackathon}</p>
              </div>
            </div>
          )}

          {section === "timeline" && (
            <div className="mh-card">
              <h2 style={{ margin: "0 0 16px" }}>Hackathon Timeline ({settings.edition})</h2>
              <div className="mh-card-grid-4">
                <div className="mh-accent-card yellow"><div className="mh-accent-label">Registration Opens</div><div className="mh-accent-val">{fmtDate(settings.registrationStart)}</div></div>
                <div className="mh-accent-card orange"><div className="mh-accent-label">Registration Closes</div><div className="mh-accent-val">{fmtDate(settings.registrationEnd)}</div></div>
                <div className="mh-accent-card blue"><div className="mh-accent-label">Phase 1 Deadline</div><div className="mh-accent-val">{fmtDate(settings.phase1Deadline)}</div></div>
                <div className="mh-accent-card green"><div className="mh-accent-label">Phase 2 Deadline</div><div className="mh-accent-val">{fmtDate(settings.phase2Deadline)}</div></div>
              </div>
            </div>
          )}

          {section === "rules" && (
            <div className="mh-card">
              <h2 style={{ margin: "0 0 14px" }}>Rules & Regulations</h2>
              <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.9, color: "#374151" }}>
                <li>Team Size must be between {settings.minTeamSize || 2} and {settings.maxTeamSize || 6} members with 1 designated Team Leader.</li>
                <li>Cross-department participation: {settings.allowCrossDepartment ? "Permitted" : "Not permitted"}.</li>
                <li>Cross-college participation: {settings.allowCrossCollege ? "Permitted" : "Single institution per team"}.</li>
                <li>A student cannot be a member of multiple teams in the same hackathon edition.</li>
                <li>All Phase 1 and Phase 2 submissions must be original work submitted before configured deadlines.</li>
                <li>Only teams officially marked Selected in published Phase 1 results unlock Phase 2 access.</li>
              </ul>
            </div>
          )}

          {section === "announcements" && (
            <div className="mh-card">
              <h2 style={{ margin: "0 0 14px", display: "flex", alignItems: "center", gap: 8 }}>
                <Megaphone size={18} color="#F5C518" /> Official Announcements
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {announcements.map((a) => (
                  <div key={a.id} style={{ padding: 14, borderRadius: 10, border: "1px solid #E5E7EB", background: "#FAFAFA" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <strong>{a.title}</strong>
                      <span className="mh-badge yellow">{fmtDate(a.createdAt)}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: 13.5, color: "#4B5563" }}>{a.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "contact" && (
            <div className="mh-card">
              <h2 style={{ margin: "0 0 14px" }}>Contact Hackathon Support</h2>
              <div className="mh-card-grid-3" style={{ marginBottom: 0 }}>
                <div className="mh-accent-card blue"><div className="mh-accent-label">Email</div><div style={{ fontWeight: 700 }}>{settings.contactEmail}</div></div>
                <div className="mh-accent-card green"><div className="mh-accent-label">Helpline</div><div style={{ fontWeight: 700 }}>{settings.contactPhone}</div></div>
                <div className="mh-accent-card purple"><div className="mh-accent-label">Address</div><div style={{ fontWeight: 700 }}>{settings.contactAddress}</div></div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Problem Details Modal */}
      {selectedProblem && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
          onClick={() => setSelectedProblem(null)}
        >
          <div className="mh-card" style={{ maxWidth: 680, width: "100%", maxHeight: "88vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 14 }}>
              <div>
                <span className="mh-badge yellow" style={{ marginBottom: 6 }}>{selectedProblem.problemCode} · {selectedProblem.domain}</span>
                <h2 style={{ margin: 0, fontSize: 20 }}>{selectedProblem.title}</h2>
              </div>
              <button className="mh-btn mh-btn-ghost" onClick={() => setSelectedProblem(null)}><X size={16} /></button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, fontSize: 13.5, lineHeight: 1.6 }}>
              <div><b>Description:</b> {selectedProblem.description}</div>
              <div><b>Problem Background:</b> {selectedProblem.background}</div>
              <div><b>Existing Challenges:</b> {selectedProblem.challenges}</div>
              <div><b>Expected Solution:</b> {selectedProblem.expectedSolution}</div>
              <div><b>Expected Outcomes:</b> {selectedProblem.expectedOutcomes}</div>
              <div><b>Technical Requirements:</b> {selectedProblem.technicalRequirements}</div>
              <div><b>Eligibility:</b> {selectedProblem.eligibilityConditions}</div>
            </div>
            <div style={{ marginTop: 18, display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button className="mh-btn mh-btn-ghost" onClick={() => setSelectedProblem(null)}>Close</button>
              <button className="mh-btn mh-btn-primary" onClick={() => navigate(isAuthenticated ? "/hackathon/portal" : "/register")}>
                {isAuthenticated ? "Select in Portal" : "Register Team to Apply"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
