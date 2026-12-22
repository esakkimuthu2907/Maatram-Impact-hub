// frontend/src/pages/games/GamesDashboard.jsx
import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  ArrowRight,
  MoreVertical,
  Trophy,
  Award,
  History,
  ShieldCheck,
  Star,
  ChevronDown,
  ChevronUp,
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
  const [showBadgesList, setShowBadgesList] = useState(false);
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
            {userProg.zipDone ? "Completed ✓" : "Ready to Play"}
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
            {userProg.wendDone ? "Completed ✓" : "Ready to Play"}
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

        <div className="week-nodes-row">
          <div className="week-nodes-line"></div>
          {weekNodes.map((node, idx) => {
            const isGift = node.isGift || idx === 6;
            return (
              <div key={idx} className="week-node-col">
                <span className="week-node-day">{node.dayLetter}</span>
                <div
                  className={`week-node-circle ${node.completed ? "completed" : ""} ${isGift ? "gift-node" : ""
                    } ${node.completed && isGift ? "unlocked" : ""}`}
                >
                  {isGift ? (
                    "🎁"
                  ) : node.completed ? (
                    <Check size={20} strokeWidth={3} />
                  ) : (
                    ""
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="streak-callout-bubble">
          <div className="callout-gift-img">🎁</div>
          <p className="callout-text">
            Unlock a bonus Zip puzzle after 7 wins in a row! Keep your streak burning daily.
          </p>
        </div>
      </div>

      {/* ─── Badges + Stay tuned (bottom of page) ─── */}
      <div className="bottom-panel-card">
        <div
          className="badges-collapsible-row"
          onClick={() => setShowBadgesList((s) => !s)}
        >
          <div className="badges-row-left">Badges</div>
          <div className="badges-row-stars">
            <Star size={18} fill="#E2E8F0" color="#94A3B8" />
            <Star size={18} fill="#E2E8F0" color="#94A3B8" />
            <Trophy size={18} color="#94A3B8" />
            {showBadgesList ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
        </div>

        {showBadgesList && (
          <div className="badges-expanded">
            <div className="badges-expanded-list">
              <span>🚀 First Step</span> • <span>🔥 3-Day Flame</span> •{" "}
              <span>⚡ Speed Zipper</span> • <span>🏆 Dual Champion</span>
            </div>
            <Link to="/games/badges" className="badges-view-all">
              View All Badges →
            </Link>
          </div>
        )}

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