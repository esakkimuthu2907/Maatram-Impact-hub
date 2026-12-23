// frontend/src/pages/games/GamesDashboard.jsx
import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  CheckCircle2,
  ArrowRight,
  MoreVertical,
  Trophy,
  Award,
  History,
  ShieldCheck,
  Star,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { gamesAPI } from "../../api/gamesAPI";
import "./GamesDashboard.css";

/* ───────── Game icons (match the design) ───────── */
function ZipIcon() {
  return (
    <svg viewBox="0 0 64 64" width="84" height="84" aria-hidden="true">
      <rect width="64" height="64" rx="10" fill="#FBD5C2" />
      {/* faint grid */}
      <g stroke="#F4B99C" strokeWidth="0.8">
        {[8, 16, 24, 32, 40, 48, 56].map((p) => (
          <g key={p}>
            <line x1={p} y1="4" x2={p} y2="60" />
            <line x1="4" y1={p} x2="60" y2={p} />
          </g>
        ))}
      </g>
      {/* orange path */}
      <polyline
        points="12,52 52,52 52,12 36,12 36,28 20,28 20,12 12,12 12,40 28,40 28,34 44,34 44,46 20,46"
        fill="none"
        stroke="#FF7A00"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* number dots */}
      {[
        [12, 52, "1"],
        [52, 52, "2"],
        [52, 12, "3"],
        [36, 28, "4"],
        [20, 28, "5"],
        [44, 34, "6"],
      ].map(([x, y, n]) => (
        <g key={n}>
          <circle cx={x} cy={y} r="3.6" fill="#111" />
          <text x={x} y={Number(y) + 1.5} fontSize="4.5" fill="#fff" textAnchor="middle" fontWeight="700">
            {n}
          </text>
        </g>
      ))}
    </svg>
  );
}

function WendIcon() {
  return (
    <div className="wend-icon-grid" aria-hidden="true">
      <div>W</div>
      <div>E</div>
      <div>D</div>
      <div>N</div>
    </div>
  );
}

export default function GamesDashboard() {
  const [dailyData, setDailyData] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showBadgesList, setShowBadgesList] = useState(true);
  const [badgePage, setBadgePage] = useState(0);
  const [pushReminders, setPushReminders] = useState(true);
  const menuRef = useRef(null);

  useEffect(() => {
    fetchChallenge();
  }, []);

  // Close the 3-dot menu when clicking outside
  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("touchstart", onDocClick);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("touchstart", onDocClick);
    };
  }, []);

  const fetchChallenge = async () => {
    try {
      const res = await gamesAPI.getDailyChallenge();
      if (res && res.data) {
        setDailyData(res.data);
      } else if (res && res.success) {
        setDailyData(res);
      }
    } catch (err) {
      console.warn("Games data load notice:", err);
      setDailyData({
        puzzleNumber: 163,
        date: new Date().toISOString().split("T")[0],
        userProgress: { zipDone: false, wendDone: false, todayXP: 0 },
        streak: {
          currentStreak: 1,
          longestStreak: 4,
          totalXP: 450,
          gamesCompleted: 8,
          weekNodes: [
            { dayLetter: "W", completed: true, isGift: false },
            { dayLetter: "T", completed: false, isGift: false },
            { dayLetter: "F", completed: false, isGift: false },
            { dayLetter: "S", completed: false, isGift: false },
            { dayLetter: "S", completed: false, isGift: false },
            { dayLetter: "M", completed: false, isGift: false },
            { dayLetter: "T", completed: false, isGift: true },
          ],
        },
        community: { totalPlayersToday: 42, avgZipTime: 35, avgWendTime: 30 },
      });
    }
  };

  const streak = dailyData?.streak || {
    currentStreak: 0,
    longestStreak: 0,
    totalXP: 0,
    gamesCompleted: 0,
    weekNodes: [],
  };

  const userProg = dailyData?.userProgress || {
    zipDone: false,
    wendDone: false,
    todayXP: 0,
  };

  const todayFormatted = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const weekNodes =
    streak.weekNodes && streak.weekNodes.length > 0
      ? streak.weekNodes
      : [
        { dayLetter: "W", completed: streak.currentStreak >= 1 },
        { dayLetter: "T", completed: streak.currentStreak >= 2 },
        { dayLetter: "F", completed: streak.currentStreak >= 3 },
        { dayLetter: "S", completed: streak.currentStreak >= 4 },
        { dayLetter: "S", completed: streak.currentStreak >= 5 },
        { dayLetter: "M", completed: streak.currentStreak >= 6 },
        { dayLetter: "T", completed: streak.currentStreak >= 7, isGift: true },
      ];

  const menuItems = [
    { to: "/games/leaderboard", label: "Leaderboard", Icon: Trophy, color: "#f59e0b" },
    { to: "/games/badges", label: "Badges & Awards", Icon: Award, color: "#8b5cf6" },
    { to: "/games/history", label: "Game History", Icon: History, color: "#0284c7" },
    { to: "/games/profile", label: "Player Profile", Icon: ShieldCheck, color: "#10b981" },
  ];

  return (
    <div className="games-hub-container">
      {/* ─── Yellow Banner ─── */}
      <div className="games-header-banner">
        <div className="games-banner-left">
          <h1>
            <span>Maatram Daily Games</span>
            <span className="banner-sparkle">✨</span>
          </h1>
          <div className="banner-date">📅 Today: {todayFormatted}</div>
        </div>

        <div className="games-banner-right">
          <div className="games-quick-stats">
            <div className="quick-stat-chip">
              <div className="quick-stat-val">{streak.currentStreak}🔥</div>
              <div className="quick-stat-lbl">Win Streak</div>
            </div>
            <div className="quick-stat-chip">
              <div className="quick-stat-val">{streak.totalXP}</div>
              <div className="quick-stat-lbl">Total XP</div>
            </div>
          </div>

          {/* 3-dot navigation menu */}
          <div className="games-menu-wrap" ref={menuRef}>
            <button
              type="button"
              className="games-menu-btn"
              aria-label="Games hub navigation"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <MoreVertical size={20} />
            </button>

            {menuOpen && (
              <div className="games-menu-dropdown">
                <div className="games-menu-title">Games Hub Navigation</div>
                {menuItems.map(({ to, label, Icon, color }) => (
                  <Link
                    key={to}
                    to={to}
                    className="games-menu-item"
                    onClick={() => setMenuOpen(false)}
                  >
                    <Icon size={20} color={color} />
                    <span>{label}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ─── Today's Challenges ─── */}
      <div className="section-heading-row">
        <h2>Today's Daily Common Challenges</h2>
      </div>

      <div className="games-grid">
        {/* ZIP */}
        <div className="game-card">
          <div
            className={`game-card-badge ${userProg.zipDone ? "badge-completed" : "badge-pending"
              }`}
          >
            {userProg.zipDone ? (
              <>
                <CheckCircle2 size={14} strokeWidth={2.4} /> Completed
              </>
            ) : (
              "Ready to Play"
            )}
          </div>

          <div className="game-card-top">
            <div className="game-icon-wrap">
              <ZipIcon />
            </div>
            <h3>ZIP</h3>
          </div>

          <Link
            to="/games/zip"
            className={`play-game-btn ${userProg.zipDone ? "completed-btn" : ""}`}
          >
            {userProg.zipDone ? "Replay ZIP (Practice)" : "Play ZIP Challenge"}
            <ArrowRight size={18} />
          </Link>
        </div>

        {/* WEND */}
        <div className="game-card">
          <div
            className={`game-card-badge ${userProg.wendDone ? "badge-completed" : "badge-pending"
              }`}
          >
            {userProg.wendDone ? (
              <>
                <CheckCircle2 size={14} strokeWidth={2.4} /> Completed
              </>
            ) : (
              "Ready to Play"
            )}
          </div>

          <div className="game-card-top">
            <div className="game-icon-wrap">
              <WendIcon />
            </div>
            <h3>WEND</h3>
          </div>

          <Link
            to="/games/wend"
            className={`play-game-btn ${userProg.wendDone ? "completed-btn" : ""}`}
          >
            {userProg.wendDone ? "Replay WEND (Practice)" : "Play WEND Challenge"}
            <ArrowRight size={18} />
          </Link>
        </div>
      </div>

      {/* ─── Win Streak Tracker ─── */}
      <div className="streak-tracker-card">
        <div className="streak-card-top">
          <h2 className="streak-title-heading">
            <span>{streak.currentStreak}-day win streak</span>
            <span className="streak-flame-icon">🔥</span>
          </h2>
        </div>

        <div className="streak-callout-bubble">
          <p className="callout-text">
            {streak.currentStreak > 0
              ? "You won back your streak!"
              : "Win a puzzle today to start your streak!"}
          </p>
          <svg
            className="callout-flame-svg"
            viewBox="0 0 36 42"
            width="32"
            height="36"
            aria-hidden="true"
          >
            <path
              d="M19.5 2C19.5 2 29 10.5 29 21.5C29 28.9558 23.6274 35 17 35C10.3726 35 5 28.9558 5 21.5C5 16.5 7.5 12 10.5 9C10.5 9 10 14.5 13 16.5C13 16.5 12 8.5 19.5 2Z"
              fill="#F59E0B"
            />
            <path
              d="M17.5 16C17.5 16 22.5 20.2 22.5 25.5C22.5 29.0899 19.8137 32 16.5 32C13.1863 32 10.5 29.0899 10.5 25.5C10.5 22.8 11.8 20.5 13.5 19C13.5 19 13.3 21.8 15 22.8C15 22.8 14.4 19 17.5 16Z"
              fill="#FCD34D"
            />
          </svg>
        </div>

        <div className="week-nodes-row">
          <div className="week-nodes-line"></div>
          {weekNodes.map((node, idx) => {
            const isHighlighted =
              idx === 0 && streak.currentStreak > 0
                ? true
                : node.completed && idx > 0;
            return (
              <div key={idx} className="week-node-col">
                <span className="week-node-day">{node.dayLetter}</span>
                <div
                  className={`week-node-circle ${
                    isHighlighted ? "completed" : ""
                  }`}
                >
                  {idx === 0 && streak.currentStreak > 0 ? (
                    streak.currentStreak
                  ) : node.completed ? (
                    <Check size={18} strokeWidth={3} />
                  ) : (
                    ""
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="streak-section-divider" />

        {/* ─── Badges Section ─── */}
        <div
          className="badges-collapsible-row"
          onClick={() => setShowBadgesList((s) => !s)}
        >
          <div className="badges-row-left">Badges</div>
          <div className="badges-row-stars">
            {showBadgesList ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </div>
        </div>

        {showBadgesList && (
          <div className="badges-carousel-wrap">
            <div className="badges-grid-row">
              {[
                {
                  days: "3 days",
                  name: "Star",
                  unlocked: Math.max(streak.currentStreak, streak.longestStreak) >= 3,
                  icon: "star",
                },
                {
                  days: "5 days",
                  name: "Superstar",
                  unlocked: Math.max(streak.currentStreak, streak.longestStreak) >= 5,
                  icon: "superstar",
                },
                {
                  days: "7 days",
                  name: "Champion",
                  unlocked: Math.max(streak.currentStreak, streak.longestStreak) >= 7,
                  icon: "champion",
                },
                {
                  days: "31 days",
                  name: "Icon",
                  unlocked: Math.max(streak.currentStreak, streak.longestStreak) >= 31,
                  icon: "icon",
                },
              ].map((b, i) => (
                <div
                  key={b.name}
                  className={`badge-milestone-item ${
                    badgePage === i ? "active-dot" : ""
                  }`}
                >
                  <div className="badge-milestone-icon">
                    {b.icon === "star" && (
                      <svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true">
                        <polygon
                          points="24,4 30,17 44,19 34,29 36,43 24,36 12,43 14,29 4,19 18,17"
                          fill={b.unlocked ? "#F5B800" : "#D1D5DB"}
                          stroke={b.unlocked ? "#D97706" : "#9CA3AF"}
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                    {b.icon === "superstar" && (
                      <svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true">
                        <polygon
                          points="24,4 30,17 44,19 34,29 36,43 24,36 12,43 14,29 4,19 18,17"
                          fill="none"
                          stroke={b.unlocked ? "#F59E0B" : "#B8BEC6"}
                          strokeWidth="2.5"
                          strokeLinejoin="round"
                        />
                        <polygon
                          points="24,13 27.5,20.5 35.5,21.7 29.8,27.3 31.1,35.2 24,31.5 16.9,35.2 18.2,27.3 12.5,21.7 20.5,20.5"
                          fill={b.unlocked ? "#FCD34D" : "#E2E6EB"}
                        />
                      </svg>
                    )}
                    {b.icon === "champion" && (
                      <svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true">
                        <path
                          d="M14 10H34V22C34 27.5 29.5 32 24 32C18.5 32 14 27.5 14 22V10Z"
                          fill={b.unlocked ? "#F59E0B" : "#D1D5DB"}
                        />
                        <path
                          d="M14 13H9C9 19 11 22 14 22M34 13H39C39 19 37 22 34 22"
                          fill="none"
                          stroke={b.unlocked ? "#D97706" : "#B8BEC6"}
                          strokeWidth="2.5"
                        />
                        <rect
                          x="21"
                          y="32"
                          width="6"
                          height="6"
                          fill={b.unlocked ? "#D97706" : "#B8BEC6"}
                        />
                        <rect
                          x="16"
                          y="38"
                          width="16"
                          height="4"
                          rx="1.5"
                          fill={b.unlocked ? "#B45309" : "#9CA3AF"}
                        />
                        <polygon
                          points="24,15 25.8,19 30,19.5 27,22.4 27.7,26.5 24,24.5 20.3,26.5 21,22.4 18,19.5 22.2,19"
                          fill="#FFFFFF"
                        />
                      </svg>
                    )}
                    {b.icon === "icon" && (
                      <svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true">
                        <rect
                          x="14"
                          y="6"
                          width="20"
                          height="14"
                          rx="2"
                          fill={b.unlocked ? "#F59E0B" : "#D1D5DB"}
                        />
                        <circle
                          cx="24"
                          cy="29"
                          r="12"
                          fill={b.unlocked ? "#FBBF24" : "#E2E6EB"}
                          stroke={b.unlocked ? "#D97706" : "#B8BEC6"}
                          strokeWidth="2"
                        />
                        <polygon
                          points="24,22 26,26.5 31,27 27.3,30.2 28.4,35 24,32.5 19.6,35 20.7,30.2 17,27 22,26.5"
                          fill="#FFFFFF"
                        />
                      </svg>
                    )}
                  </div>
                  <div className="badge-milestone-days">{b.days}</div>
                  <div className="badge-milestone-name">{b.name}</div>
                </div>
              ))}
            </div>

            <div className="badges-pagination-bar">
              <div className="badges-dots">
                {[0, 1, 2, 3].map((dot) => (
                  <button
                    key={dot}
                    type="button"
                    className={`badges-dot ${badgePage === dot ? "active" : ""}`}
                    onClick={() => setBadgePage(dot)}
                    aria-label={`Badge page ${dot + 1}`}
                  />
                ))}
              </div>
              <div className="badges-arrows">
                <button
                  type="button"
                  className="badges-arrow-btn"
                  onClick={() => setBadgePage((p) => (p > 0 ? p - 1 : 0))}
                  aria-label="Previous badges"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  className="badges-arrow-btn"
                  onClick={() => setBadgePage((p) => (p < 3 ? p + 1 : 3))}
                  aria-label="Next badges"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="streak-section-divider" />

        {/* ─── Stay tuned ─── */}
        <div className="stay-tuned-row">
          <div>
            <h4 className="stay-tuned-title">Stay tuned</h4>
            <p className="stay-tuned-subtitle">
              Get daily push reminders + follow the Zip page
            </p>
          </div>
          <label className="switch-toggle">
            <input
              type="checkbox"
              checked={pushReminders}
              onChange={() => setPushReminders((p) => !p)}
            />
            <span className="slider-round"></span>
          </label>
        </div>
      </div>
    </div>
  );
}