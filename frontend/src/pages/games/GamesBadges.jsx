// frontend/src/pages/games/GamesBadges.jsx
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Award, Flame, Zap, Trophy, Crown, Gift, Rocket, Sparkles } from "lucide-react";
import { gamesAPI } from "../../api/gamesAPI";

const INK = "#111827";

const ICON_MAP = {
  Rocket,
  Flame,
  Gift,
  Crown,
  Zap,
  Sparkles,
  Trophy,
};

const SAMPLE_BADGES = [
  { id: "first_game", name: "First Step", description: "Completed your first daily game puzzle", icon: "Rocket", xpReward: 50, isUnlocked: true },
  { id: "streak_3", name: "Streak Novice", description: "Maintained a 3-day win streak", icon: "Flame", xpReward: 100, isUnlocked: true },
  { id: "streak_7", name: "Week Warrior", description: "Achieved a full 7-day win streak & unlocked bonus puzzle!", icon: "Gift", xpReward: 250, isUnlocked: false },
  { id: "streak_30", name: "Monthly Legend", description: "Completed a 30-day streak of daily games", icon: "Crown", xpReward: 500, isUnlocked: false },
  { id: "speed_zip", name: "Speed Zipper", description: "Solved the ZIP puzzle in under 30 seconds", icon: "Zap", xpReward: 150, isUnlocked: true },
  { id: "speed_wend", name: "Word Wizard", description: "Solved the WEND word puzzle in under 20 seconds", icon: "Sparkles", xpReward: 150, isUnlocked: false },
  { id: "perfect_dual", name: "Daily Dual Master", description: "Completed both ZIP and WEND games in a single day", icon: "Trophy", xpReward: 200, isUnlocked: false },
];

export default function GamesBadges() {
  const [badges, setBadges] = useState([]);

  useEffect(() => {
    async function load() {
      try {
        const res = await gamesAPI.getBadges();
        const data = res.data || res;
        if (data && data.badges) {
          setBadges(data.badges);
        }
      } catch (err) {
        setBadges(SAMPLE_BADGES);
      }
    }
    load();
  }, []);

  const unlockedCount = badges.filter((b) => b.isUnlocked).length;

  return (
    <div
      style={{
        maxWidth: 960,
        margin: "0 auto",
        padding: "24px 20px 60px",
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
      }}
    >
      <Link
        to="/games"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          color: INK,
          textDecoration: "none",
          fontWeight: 700,
          fontSize: 13.5,
          marginBottom: 16,
        }}
      >
        <ArrowLeft size={16} strokeWidth={2.5} />
        <span>Back to Games Hub</span>
      </Link>

      {/* Header banner */}
      <div
        style={{
          background: "linear-gradient(135deg, #FFD426, #FDB827)",
          borderRadius: 24,
          padding: "30px 32px",
          textAlign: "center",
          marginBottom: 28,
          boxShadow: "0 12px 32px rgba(253, 184, 39, 0.35)",
        }}
      >
        <h1
          style={{
            fontSize: 28,
            fontWeight: 800,
            margin: "0 0 8px",
            color: INK,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
          }}
        >
          <span>Badges & Achievements</span>
          <span
            style={{
              width: 44,
              height: 44,
              borderRadius: "50%",
              background: "#fff",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
            }}
          >
            <Award size={24} color={INK} />
          </span>
        </h1>
        <p style={{ color: "#4A3F10", fontSize: 14.5, fontWeight: 500, margin: 0 }}>
          Unlocked <strong>{unlockedCount}</strong> of <strong>{badges.length}</strong> available trophies
        </p>
      </div>

      {/* Badge grid: every card uses the same style, only the status pill changes */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
          gap: 20,
        }}
      >
        {badges.map((b) => {
          const IconComponent = ICON_MAP[b.icon] || Trophy;
          return (
            <div
              key={b.id}
              style={{
                background: "#fff",
                borderRadius: 20,
                padding: "24px 20px",
                border: "2px solid #FDE047",
                boxShadow: "0 8px 24px rgba(253, 224, 71, 0.25)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #FEF08A, #F59E0B)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#78350F",
                  marginBottom: 14,
                  boxShadow: "0 4px 14px rgba(245, 158, 11, 0.35)",
                }}
              >
                <IconComponent size={30} />
              </div>

              <h3 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 800, color: INK }}>{b.name}</h3>

              <p style={{ margin: "0 0 16px", fontSize: 13, color: "#64748B", lineHeight: 1.4 }}>
                {b.description}
              </p>

              <div style={{ marginTop: "auto", display: "flex", alignItems: "center", gap: 6 }}>
                <span
                  style={{
                    background: b.isUnlocked ? "#DCFCE7" : "#F1F5F9",
                    color: b.isUnlocked ? "#15803D" : "#64748B",
                    padding: "4px 12px",
                    borderRadius: 20,
                    fontSize: 12,
                    fontWeight: 800,
                  }}
                >
                  {b.isUnlocked ? "Unlocked ✓" : "Locked 🔒"}
                </span>
                <span style={{ fontSize: 12, fontWeight: 700, color: "#F59E0B" }}>+{b.xpReward} XP</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}