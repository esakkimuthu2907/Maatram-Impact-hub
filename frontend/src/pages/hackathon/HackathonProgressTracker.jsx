// frontend/src/pages/hackathon/HackathonProgressTracker.jsx
import React, { useState } from "react";

/**
 * 10-stage Hackathon Progress Tracker drawn as a flow diagram.
 * Reads the same `stages` array from meData: [{ key, label, status }]
 * status = "Completed" | "In Progress" | "Pending" | "Locked"
 *
 * Two views (toggle), Step Flow first:
 *  1. Step Flow - "STEP 01" arrow banners, dashed circles and a wave line
 *  2. Roadmap   - winding colored ribbon with numbered nodes + callouts
 */

const DEFAULT_LABELS = [
    "Registration", "Team Creation", "Phase 1 Submission", "Evaluation", "Slot Allocation",
    "Phase 1 Result", "Phase 2", "Meeting", "Final Evaluation", "Final Result",
];

const STAGE_HINTS = [
    "Complete your hackathon registration",
    "Create your team and generate a Team ID",
    "Submit your Phase 1 idea proposal",
    "Phase 1 proposals are evaluated",
    "Book your presentation / meeting slot",
    "Phase 1 results are published",
    "Submit your detailed Phase 2 project",
    "Meet your mentor / evaluator",
    "Final round evaluation",
    "Final results and certificates",
];

// short description shown inside each roadmap stage
const SHORT_HINTS = [
    "Register for Maatram HackForge",
    "Create team & get your Team ID",
    "Submit your idea proposal",
    "Judges review your proposal",
    "Book your presentation slot",
    "Selection results published",
    "Submit detailed project",
    "Meet your mentor / evaluator",
    "Final round evaluation",
    "Final results & certificates",
];

// wrap a description into short lines
function wrap(text = "", max = 23) {
    const out = [];
    let cur = "";
    text.split(" ").forEach((w) => {
        if ((cur + " " + w).trim().length > max) { out.push(cur); cur = w; }
        else cur = (cur + " " + w).trim();
    });
    if (cur) out.push(cur);
    return out;
}

// one color per stage (taken from your two reference diagrams)
const PALETTE = [
    { bg: "#EA4C5A", fg: "#fff" },
    { bg: "#F29550", fg: "#fff" },
    { bg: "#FCEB00", fg: "#111" },
    { bg: "#BBCF00", fg: "#fff" },
    { bg: "#66C4EE", fg: "#fff" },
    { bg: "#8641B8", fg: "#fff" },
    { bg: "#14B1BF", fg: "#fff" },
    { bg: "#0FAF6B", fg: "#fff" },
    { bg: "#FFC845", fg: "#111" },
    { bg: "#0F1F3F", fg: "#fff" },
];

const NODE_GREEN = "#028141";
const dim = (s) => (s === "Locked" ? 0.3 : s === "Pending" ? 0.65 : 1);

// blend a hex colour towards white (a = 1 keeps it, lower = lighter)
function mix(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    const f = (c) => Math.round(255 - (255 - c) * a);
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// split a label into at most 2 lines at the word nearest the middle
function lines(label = "") {
    if (label.length <= 14 || !label.includes(" ")) return [label];
    const words = label.split(" ");
    let best = 1, bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
        const diff = Math.abs(words.slice(0, i).join(" ").length - words.slice(i).join(" ").length);
        if (diff < bestDiff) { bestDiff = diff; best = i; }
    }
    return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

/* ---------- small icons ---------- */
function Check({ cx, cy }) {
    return <path d={`M ${cx - 11} ${cy} l 8 9 l 16 -18`} fill="none" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />;
}
function LockIcon({ cx, cy }) {
    return (
        <g transform={`translate(${cx - 8} ${cy - 10})`}>
            <rect x="1" y="9" width="14" height="10" rx="2" fill="#fff" />
            <path d="M4 9 V6 a4 4 0 0 1 8 0 V9" fill="none" stroke="#fff" strokeWidth="2" />
        </g>
    );
}

/* ---------- numbered node (used by the roadmap) ---------- */
function Node({ cx, cy, status, n }) {
    const fill = status === "Locked" ? "#6B7280" : status === "Pending" ? "#2563EB" : NODE_GREEN;
    return (
        <g>
            {status === "In Progress" && <circle cx={cx} cy={cy} r={33} fill="none" stroke={NODE_GREEN} strokeWidth="3" className="mh-pt-pulse" />}
            <circle cx={cx} cy={cy} r={26} fill={fill} />
            {status === "Completed" ? <Check cx={cx} cy={cy} /> : status === "Locked" ? <LockIcon cx={cx} cy={cy} /> : (
                <text x={cx} y={cy + 10} textAnchor="middle" fontSize="28" fontWeight="800" fill="#fff">{n}</text>
            )}
        </g>
    );
}

/* ============================================================
 * VIEW 1 - Step Flow (arrow banners + dashed circles + wave,
 * like reference image 2). Two rows of 5 stages.
 * ============================================================ */
function FlowRow({ items, start }) {
    const step = 190, x0 = 100, cy = 130, r = 68;
    const cxs = items.map((_, k) => x0 + k * step);
    const nodeX = cxs.slice(0, -1).map((x) => x + step / 2);

    let wave = `M ${nodeX[0] - 100} ${cy - 55} Q ${nodeX[0] - 45} ${cy + 20} ${nodeX[0]} ${cy}`;
    nodeX.slice(1).forEach((nx, k) => {
        wave += ` Q ${(nodeX[k] + nx) / 2} ${cy + (k % 2 === 0 ? -75 : 75)} ${nx} ${cy}`;
    });
    wave += ` Q ${nodeX[nodeX.length - 1] + 45} ${cy + 75} ${nodeX[nodeX.length - 1] + 100} ${cy + 55}`;

    return (
        <svg viewBox="0 0 1000 270" style={{ width: "100%", height: "auto", display: "block" }}>
            <path d={wave} fill="none" stroke="#111" strokeWidth="4" strokeLinecap="round" />

            {items.map((st, k) => {
                const i = start + k;
                const top = k % 2 === 0;
                const bx = cxs[k] - 70, by = top ? 12 : 220, bw = 140, bh = 38;
                const ls = lines(st.label);
                const locked = st.status === "Locked";
                return (
                    <g key={i} opacity={dim(st.status)}>
                        <title>{STAGE_HINTS[i]}</title>
                        <circle cx={cxs[k]} cy={cy} r={r} fill="#fff" stroke={locked ? "#9CA3AF" : PALETTE[i].bg} strokeWidth="2.5" strokeDasharray="5 5" />
                        {ls.map((l, j) => (
                            <text key={j} x={cxs[k]} y={cy - (ls.length > 1 ? 8 : 2) + j * 16} textAnchor="middle" fontSize="13" fontWeight="600" fill="#1F2937">{l}</text>
                        ))}
                        <text x={cxs[k]} y={cy + 40} textAnchor="middle" fontSize="11" fontWeight="700" fill={st.status === "Completed" ? "#15803D" : st.status === "In Progress" ? "#B45309" : "#6B7280"}>
                            {st.status === "Completed" ? "✓ Completed" : st.status}
                        </text>
                        <polygon points={`${bx},${by} ${bx + bw - 14},${by} ${bx + bw},${by + bh / 2} ${bx + bw - 14},${by + bh} ${bx},${by + bh}`} fill={PALETTE[i].bg} />
                        <text x={bx + 14} y={by + 24} fontSize="14" fontWeight="700" fill={PALETTE[i].fg}>STEP {String(i + 1).padStart(2, "0")}</text>
                    </g>
                );
            })}

            {nodeX.map((nx, k) => {
                const a = items[k].status, b = items[k + 1].status;
                const done = a === "Completed";
                const active = a === "In Progress" || (done && b !== "Completed" && b !== "Locked");
                return (
                    <g key={k}>
                        {active && <circle cx={nx} cy={cy} r={14} fill="none" stroke={PALETTE[start + k].bg} strokeWidth="3" className="mh-pt-pulse" />}
                        <circle cx={nx} cy={cy} r={9} fill={done ? NODE_GREEN : "#fff"} stroke="#111" strokeWidth="3.5" />
                    </g>
                );
            })}
        </svg>
    );
}

function StepFlow({ stages }) {
    return (
        <div>
            <FlowRow items={stages.slice(0, 5)} start={0} />
            <FlowRow items={stages.slice(5, 10)} start={5} />
        </div>
    );
}

/* ============================================================
 * VIEW 2 - Roadmap (winding ribbon, like reference image 1)
 * Row 1: stages 1-3 (left to right) | right turn = stage 4
 * Row 2: stages 5-7 (right to left) | left turn  = stage 8
 * Row 3: stages 9-10 (left to right)
 * ============================================================ */
function Roadmap({ stages }) {
    const R = 100, W = 54, Y1 = 152, Y2 = 352, Y3 = 552;
    const col = (i) => mix(PALETTE[i].bg, dim(stages[i].status));

    // arrow banner pointing from `tail` to `tip` (tail sits under the previous arrow's head = no gap)
    const arrow = (i, tail, tip, y) => {
        const d = tip > tail ? 1 : -1;
        const h = tip - d * 30;
        const pts = [[tail, y - 27], [h, y - 27], [h, y - 34], [tip, y], [h, y + 34], [h, y + 27], [tail, y + 27]]
            .map((q) => q.join(",")).join(" ");
        return <polygon key={`a${i}`} points={pts} fill={col(i)} />;
    };
    const head = (i, x, y, rot) => (
        <polygon key={`h${i}`} transform={`translate(${x} ${y}) rotate(${rot})`} points="-8,-34 22,0 -8,34" fill={col(i)} />
    );
    const band = (i, d) => <path key={`b${i}`} d={d} fill="none" stroke={col(i)} strokeWidth={W} />;

    const nodes = [
        [255, Y1], [425, Y1], [595, Y1], [780, 252], [577, Y2],
        [414, Y2], [251, Y2], [70, 452], [271, Y3], [451, Y3],
    ];
    // [x, y] of each stage box; its description card sits right below it
    const boxes = [
        [180, 6], [350, 6], [520, 6], [818, 196], [502, 398],
        [339, 398], [176, 398], [-119, 396], [196, 591], [376, 591],
    ];

    return (
        <svg viewBox="-135 0 1135 715" style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label="Hackathon 10 stage roadmap">
            {/* drawn from the last stage to the first, so every arrow head sits on top of the next stage's tail */}
            {arrow(9, 348, 531, Y3)}
            {arrow(8, 168, 372, Y3)}
            {band(7, `M 194 ${Y2} L 170 ${Y2} A ${R} ${R} 0 0 0 170 ${Y3}`)}
            {head(7, 170, Y3, 0)}
            {arrow(6, 357, 170, Y2)}
            {arrow(5, 519, 333, Y2)}
            {arrow(4, 682, 495, Y2)}
            {band(3, `M 656 ${Y1} L 680 ${Y1} A ${R} ${R} 0 0 1 680 ${Y2}`)}
            {head(3, 680, Y2, 180)}
            {arrow(2, 486, 680, Y1)}
            {arrow(1, 316, 510, Y1)}
            {arrow(0, 170, 340, Y1)}

            {/* start marker */}
            <g>
                <polygon points={`85,${Y1 - 19} 150,${Y1 - 19} 168,${Y1} 150,${Y1 + 19} 85,${Y1 + 19}`} fill={NODE_GREEN} />
                <text x="116" y={Y1 + 5} textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">START</text>
            </g>

            {/* end marker */}
            <g>
                <rect x="569" y={Y3 - 19} width="72" height="38" rx="19" fill={PALETTE[9].bg} />
                <text x="605" y={Y3 + 5} textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">END</text>
            </g>

            {boxes.map(([x, y], i) => {
                const st = stages[i];
                const ls = lines(st.label);
                const ds = wrap(SHORT_HINTS[i], 22).slice(0, 2);
                const cy = y + 72; // description card top
                const locked = st.status === "Locked";
                return (
                    <g key={i}>
                        <title>{STAGE_HINTS[i]}</title>

                        {/* stage box */}
                        <g opacity={locked ? 0.45 : 1}>
                            <rect x={x} y={y} width={150} height={64} rx={12} fill={PALETTE[i].bg} />
                            {ls.map((l, k) => (
                                <text key={k} x={x + 75} y={y + 21 + k * 17} textAnchor="middle" fontSize="14" fontWeight="700" fill={PALETTE[i].fg}>{l}</text>
                            ))}
                            <text x={x + 75} y={y + 58} textAnchor="middle" fontSize="11" fontWeight="600" fill={PALETTE[i].fg} opacity="0.92">
                                {st.status === "Completed" ? "✓ Completed" : st.status}
                            </text>
                        </g>

                        {/* description card below the box */}
                        <g opacity={locked ? 0.6 : 1}>
                            <polygon points={`${x + 68},${cy} ${x + 75},${cy - 6} ${x + 82},${cy}`} fill={PALETTE[i].bg} />
                            <rect x={x} y={cy} width={150} height={40} rx={10} fill="#fff" stroke="#E5E7EB" />
                            {ds.map((l, k) => (
                                <text key={k} x={x + 14} y={cy + (ds.length > 1 ? 17 : 24) + k * 13} fontSize="10.5" fontWeight="500" fill="#4B5563">{l}</text>
                            ))}
                        </g>
                    </g>
                );
            })}

            {nodes.map(([cx, cy], i) => <Node key={i} cx={cx} cy={cy} status={stages[i].status} n={i + 1} />)}
        </svg>
    );
}

/* ============================================================
 * Main
 * ============================================================ */
export default function HackathonProgressTracker({ stages: rawStages = [] }) {
    const [view, setView] = useState("roadmap"); // Roadmap opens first

    // always work with exactly 10 stages, even if backend sends fewer
    const stages = DEFAULT_LABELS.map((label, i) => ({
        key: rawStages[i]?.key || `stage${i + 1}`,
        label: rawStages[i]?.label || label,
        status: rawStages[i]?.status || "Locked",
    }));

    const done = stages.filter((s) => s.status === "Completed").length;
    const pct = Math.round((done / stages.length) * 100);
    const current = stages.findIndex((s) => s.status !== "Completed");

    return (
        <div>
            <style>{`
        @keyframes mhPtPulse { 0% { transform: scale(.85); opacity: .9; } 100% { transform: scale(1.3); opacity: 0; } }
        .mh-pt-pulse { transform-box: fill-box; transform-origin: center; animation: mhPtPulse 1.6s ease-out infinite; }
        @media (prefers-reduced-motion: reduce) { .mh-pt-pulse { animation: none; } }
        .mh-pt-scroll { overflow-x: auto; }
        .mh-pt-scroll > svg, .mh-pt-scroll > div { min-width: 680px; }
      `}</style>

            <div className="mh-card" style={{ marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
                    <h3 style={{ margin: 0 }}>Hackathon Progress Tracker</h3>
                    <div style={{ display: "flex", gap: 8 }}>
                        <button type="button" className={`mh-btn ${view === "roadmap" ? "mh-btn-primary" : "mh-btn-ghost"}`} onClick={() => setView("roadmap")}>Roadmap</button>
                        <button type="button" className={`mh-btn ${view === "flow" ? "mh-btn-primary" : "mh-btn-ghost"}`} onClick={() => setView("flow")}>Step Flow</button>
                    </div>
                </div>
                <div style={{ fontSize: 13, color: "#6B7280", marginBottom: 8 }}>
                    {current === -1 ? "All stages completed" : <>Now at <b style={{ color: "#111827" }}>Stage {current + 1}: {stages[current].label}</b></>} · {done} of {stages.length} done
                </div>
                <div style={{ height: 10, borderRadius: 999, background: "#F3F4F6", overflow: "hidden" }} aria-label={`${pct}% complete`}>
                    <div style={{ width: `${pct}%`, height: "100%", background: "#F5C518", transition: "width .5s ease" }} />
                </div>
            </div>

            <div className="mh-card">
                <div className="mh-pt-scroll">
                    {view === "flow" ? <StepFlow stages={stages} /> : <Roadmap stages={stages} />}
                </div>
            </div>
        </div>
    );
}