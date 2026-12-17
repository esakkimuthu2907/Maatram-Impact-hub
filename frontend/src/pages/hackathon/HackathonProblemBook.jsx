// frontend/src/pages/hackathon/HackathonProblemBook.jsx
import React, { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, BookOpen, CheckCircle2 } from "lucide-react";
import MaatramLogo from "../../components/common/MaatramLogo";

export default function HackathonProblemBook({ problems = [], onSelect }) {
  // page 0 = Cover, page 1 = Index, pages 2..(problems.length + 1) = Individual Problem Statements
  const totalPages = problems.length + 2;
  const [page, setPage] = useState(0);
  const [flipDir, setFlipDir] = useState("next");

  const goPage = (target) => {
    const clamped = Math.max(0, Math.min(totalPages - 1, target));
    if (clamped === page) return;
    setFlipDir(clamped > page ? "next" : "prev");
    setPage(clamped);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight") goPage(page + 1);
      if (e.key === "ArrowLeft") goPage(page - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, totalPages]);

  const currentProblem = page >= 2 ? problems[page - 2] : null;
  const themesCount = new Set(problems.map((p) => p.domain)).size;
  const maatramCount = problems.filter((p) => p.isMaatramSpecific).length;

  return (
    <div className="mh-book-wrap">
      {/* Top Page-Turner Controls */}
      <div className="mh-book-controls">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <BookOpen size={17} color="#B45309" />
          <strong style={{ fontSize: 14 }}>Maatram HackForge 2026–27 Catalogue</strong>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="mh-btn mh-btn-ghost"
            disabled={page === 0}
            onClick={() => goPage(page - 1)}
          >
            <ChevronLeft size={15} /> Previous Page
          </button>

          <select
            className="mh-select"
            style={{ width: 210 }}
            value={page}
            onChange={(e) => goPage(Number(e.target.value))}
          >
            <option value={0}>Cover Page</option>
            <option value={1}>Index — All {problems.length} Statements</option>
            {problems.map((p, idx) => (
              <option key={p.id} value={idx + 2}>
                {p.problemCode} · {p.title.slice(0, 28)}...
              </option>
            ))}
          </select>

          <button
            type="button"
            className="mh-btn mh-btn-primary"
            disabled={page >= totalPages - 1}
            onClick={() => goPage(page + 1)}
          >
            Next Page <ChevronRight size={15} />
          </button>
        </div>
      </div>

      {/* Book Page Container */}
      <div key={page} className={`mh-book-page ${flipDir === "next" ? "turn-next" : "turn-prev"}`}>
        {/* PAGE 0: COVER */}
        {page === 0 && (
          <div className="mh-book-cover">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.22em", color: "#171717" }}>
                ANNUAL HACKATHON
              </span>
              <div style={{ background: "#171717", padding: "8px 14px", borderRadius: 10 }}>
                <MaatramLogo size="sm" showTagline={false} />
              </div>
            </div>

            <div style={{ margin: "36px 0" }}>
              <div style={{ fontSize: 42, fontWeight: 900, color: "#171717", lineHeight: 1.05 }}>Maatram</div>
              <div
                style={{
                  display: "inline-block",
                  background: "#171717",
                  color: "#FFFFFF",
                  fontSize: 40,
                  fontWeight: 900,
                  padding: "4px 18px",
                  borderRadius: 12,
                  margin: "8px 0 14px",
                }}
              >
                HackForge
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "0.18em", color: "#171717" }}>2026–27</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: "#171717", marginTop: 18 }}>
                Problem Statement Catalogue
              </div>
            </div>

            <div className="mh-book-cover-footer">
              <div><b>{problems.length}</b><span>Problem Statements</span></div>
              <div><b>{themesCount}</b><span>Themes</span></div>
              <div><b>{maatramCount}</b><span>Maatram Specific</span></div>
              <div><b>{problems.length - maatramCount}</b><span>SIH Statements</span></div>
            </div>
          </div>
        )}

        {/* PAGE 1: INDEX */}
        {page === 1 && (
          <div className="mh-book-sheet">
            <div className="mh-book-sheet-header">
              <span>MAATRAM HACKFORGE 2026–27 · INDEX</span>
              <span>Page 1 of {totalPages - 1}</span>
            </div>
            <h2 style={{ margin: "0 0 12px", fontSize: 19 }}>Problem Statements at a Glance (Click any row to turn to page)</h2>
            <div className="mh-table-wrap" style={{ maxHeight: 420, overflowY: "auto" }}>
              <table className="mh-table">
                <thead>
                  <tr><th>ID</th><th>Track</th><th>Problem Statement</th><th>Theme</th></tr>
                </thead>
                <tbody>
                  {problems.map((p, idx) => (
                    <tr
                      key={p.id}
                      style={{ cursor: "pointer" }}
                      onClick={() => goPage(idx + 2)}
                      title="Click to turn to this problem statement"
                    >
                      <td><span className="mh-badge yellow">{p.problemCode}</span></td>
                      <td><span className={`mh-badge ${p.category === "Hardware" ? "purple" : "blue"}`}>{p.category}</span></td>
                      <td><b>{p.title}</b></td>
                      <td>{p.domain}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PAGES 2..N: PROBLEM STATEMENT */}
        {currentProblem && (
          <div className="mh-book-sheet">
            <div className="mh-book-sheet-header">
              <span>MAATRAM HACKFORGE 2026–27 · {currentProblem.isMaatramSpecific ? "MAATRAM SPECIFIC" : "GENERAL STATEMENT"}</span>
              <span>Page {page} of {totalPages - 1}</span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
              <span className="mh-badge yellow">{currentProblem.problemCode}</span>
              <span className={`mh-badge ${currentProblem.category === "Hardware" ? "purple" : "blue"}`}>
                Track: {currentProblem.category}
              </span>
              <span className="mh-badge green">Theme: {currentProblem.domain}</span>
            </div>

            <h2 style={{ margin: "0 0 14px", fontSize: 21, fontWeight: 900, color: "#171717" }}>
              {currentProblem.title}
            </h2>

            <div className="mh-book-sections">
              <div className="mh-book-sec">
                <div className="mh-book-sec-title">BACKGROUND</div>
                <p>{currentProblem.background}</p>
              </div>
              <div className="mh-book-sec">
                <div className="mh-book-sec-title">THE CHALLENGE</div>
                <p>{currentProblem.description}</p>
              </div>
              {currentProblem.challenges && (
                <div className="mh-book-sec">
                  <div className="mh-book-sec-title">KEY REQUIREMENTS</div>
                  <p>{currentProblem.challenges}</p>
                </div>
              )}
              <div className="mh-book-sec">
                <div className="mh-book-sec-title">EXPECTED SOLUTION</div>
                <p>{currentProblem.expectedSolution}</p>
              </div>
              {currentProblem.starterKit && (
                <div className="mh-book-sec starter">
                  <div className="mh-book-sec-title">STARTER KIT</div>
                  <p>{currentProblem.starterKit}</p>
                </div>
              )}
            </div>

            {onSelect && (
              <div style={{ marginTop: 18, display: "flex", justifyContent: "flex-end" }}>
                <button type="button" className="mh-btn mh-btn-primary" onClick={() => onSelect(currentProblem)}>
                  <CheckCircle2 size={15} /> Select {currentProblem.problemCode} for Phase 1
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
