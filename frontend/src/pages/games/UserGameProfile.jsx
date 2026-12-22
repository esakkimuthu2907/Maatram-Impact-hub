// frontend/src/pages/games/UserGameProfile.jsx
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Flame, Trophy, Zap } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { gamesAPI } from "../../api/gamesAPI";

const INK = "#111827";
const YELLOW = "#FFD426";

const cardStyle = {
  background: "#fff",
  padding: 20,
  borderRadius: 20,
  border: "1.5px solid #FDE68A",
  boxShadow: "0 4px 14px rgba(253, 184, 39, 0.18)",
};

const labelStyle = {
  fontSize: 13,
  fontWeight: 800,
  textTransform: "uppercase",
  color: "#64748B",
};

const iconTile = (bg, color) => ({
  width: 40,
  height: 40,
  borderRadius: 12,
  background: bg,
  color,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
});

export default function UserGameProfile() {
  const { user } = useApp();
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await gamesAPI.getDailyChallenge();
        const data = res.data || res;
        if (data && data.streak) {
          setProfile(data.streak);
        }
      } catch (err) {
        console.warn("Using sample profile:", err);
      }
    }
    load();
  }, []);

  const streak = profile || {
    currentStreak: 1,
    longestStreak: 4,
    totalXP: 450,
    gamesCompleted: 8,
    zipCompleted: 4,
    wendCompleted: 4,
    bestZipTime: 12,
    bestWendTime: 24,
    unlockedBadges: [],
  };

  const level = Math.floor(streak.totalXP / 200) + 1;
  const currentLevelProgress = streak.totalXP % 200;

  return (
    <div
      style={{
        maxWidth: 840,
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

      {/* Profile Card */}
      <div
        style={{
          background: "linear-gradient(135deg, #FFD426, #FDB827)",
          borderRadius: 24,
          padding: 32,
          color: INK,
          display: "flex",
          alignItems: "center",
          gap: 24,
          flexWrap: "wrap",
          marginBottom: 28,
          boxShadow: "0 12px 32px rgba(253, 184, 39, 0.35)",
        }}
      >
        <div
          style={{
            width: 84,
            height: 84,
            borderRadius: "50%",
            background: "#fff",
            color: INK,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 34,
            fontWeight: 900,
            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.15)",
          }}
        >
          {user?.profilePicture ? (
            <img
              src={user.profilePicture}
              alt=""
              style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }}
            />
          ) : (
            user?.name?.charAt(0) || "M"
          )}
        </div>

        <div style={{ flex: 1, minWidth: 240 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>
              {user?.name || "Maatram Player"}
            </h2>
            <span
              style={{
                background: INK,
                color: YELLOW,
                padding: "3px 10px",
                borderRadius: 14,
                fontSize: 11.5,
                fontWeight: 800,
              }}
            >
              Level {level}
            </span>
          </div>
          <p style={{ margin: "0 0 14px", color: "#4A3F10", fontSize: 13.5, fontWeight: 500 }}>
            {user?.college || "Maatram Foundation"} • Daily Challenge Competitor
          </p>

          {/* Level progress bar */}
          <div
            style={{
              background: "rgba(255, 255, 255, 0.55)",
              borderRadius: 10,
              height: 8,
              overflow: "hidden",
              maxWidth: 380,
              marginBottom: 6,
            }}
          >
            <div
              style={{
                background: INK,
                height: "100%",
                width: `${(currentLevelProgress / 200) * 100}%`,
                borderRadius: 10,
              }}
            />
          </div>
          <div style={{ fontSize: 11.5, color: "#4A3F10", fontWeight: 600 }}>
            {currentLevelProgress} / 200 XP to Level {level + 1}
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 20,
        }}
      >
        <div style={cardStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
            <div style={iconTile("#FEF3C7", "#F59E0B")}>
              <Flame size={22} />
            </div>
            <span style={labelStyle}>Win Streak</span>
          </div>
          <div style={{ fontSize: 28, fontWeight: 900, color: INK }}>
            {streak.currentStreak} Days
          </div>
          <div style={{ fontSize: 12, color: "#94A3B8" }}>
            Longest: {streak.longestStreak} Days
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
            <div style={iconTile("#DCFCE7", "#10B981")}>
              <Zap size={22} />
            </div>
            <span style={labelStyle}>Total Gaming XP</span>
          </div>
          <div style={{ fontSize: 28, fontWeight: 900, color: INK }}>{streak.totalXP} XP</div>
          <div style={{ fontSize: 12, color: "#94A3B8" }}>Earned across all daily puzzles</div>
        </div>

        <div style={cardStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
            <div style={iconTile("#DBEAFE", "#0284C7")}>
              <Trophy size={22} />
            </div>
            <span style={labelStyle}>Completed Games</span>
          </div>
          <div style={{ fontSize: 28, fontWeight: 900, color: INK }}>{streak.gamesCompleted}</div>
          <div style={{ fontSize: 12, color: "#94A3B8" }}>
            {streak.zipCompleted || 0} ZIP • {streak.wendCompleted || 0} WEND
          </div>
        </div>
      </div>
    </div>
  );
}