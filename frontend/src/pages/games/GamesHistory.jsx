// frontend/src/pages/games/GamesHistory.jsx
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, History, Check } from "lucide-react";

// Logos live in: frontend/public/games/zip-logo.png and wend-logo.png
// Files in /public are served from the site root, so no import is needed.
const zipLogo = "/games/zip-logo.png";
const wendLogo = "/games/wend-logo.png";

const INK = "#111827";

// Sample data. Replace with the response from your games API.
const SAMPLE_HISTORY = [
  { id: 1, type: "ZIP", date: "Nov 18, 2026", seconds: 12, xp: 125 },
  { id: 2, type: "WEND", date: "Nov 18, 2026", seconds: 24, xp: 100 },
  { id: 3, type: "ZIP", date: "Nov 17, 2026", seconds: 38, xp: 100 },
  { id: 4, type: "WEND", date: "Nov 17, 2026", seconds: 18, xp: 125 },
];

const GAME_META = {
  ZIP: { logo: zipLogo, letter: "Z", color: "#F59E0B" },
  WEND: { logo: wendLogo, letter: "W", color: "#6366F1" },
};

// Logo tile: the image is slightly scaled so the white corners are cropped.
// If the image can't load, it falls back to a colored letter tile.
function Logo({ src, alt, size, radius, letter = "?", color = "#F59E0B" }) {
  const [failed, setFailed] = useState(false);
  const showImage = src && !failed;

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        overflow: "hidden",
        flexShrink: 0,
        boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
        background: showImage ? "transparent" : color,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#fff",
        fontWeight: 800,
        fontSize: size * 0.45,
      }}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: "scale(1.07)",
            display: "block",
          }}
        />
      ) : (
        letter
      )}
    </div>
  );
}

const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

const bestTime = (games, type) => {
  const times = games.filter((g) => g.type === type).map((g) => g.seconds);
  return times.length ? formatTime(Math.min(...times)) : "--";
};

export default function GamesHistory() {
  const [games] = useState(SAMPLE_HISTORY);

  const totalXP = games.reduce((sum, g) => sum + g.xp, 0);

  const stats = [
    { emoji: "🎮", bg: "#FEF3C7", value: games.length, label: "Games Played" },
    { emoji: "⚡", bg: "#DCFCE7", value: `+${totalXP}`, label: "XP Earned" },
    { game: "ZIP", value: bestTime(games, "ZIP"), label: "Best ZIP" },
    { game: "WEND", value: bestTime(games, "WEND"), label: "Best WEND" },
  ];

  return (
    <div
      style={{
        maxWidth: 900,
        margin: "0 auto",
        padding: "24px 20px 60px",
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
      }}
    >
      <div
        style={{
          background: "linear-gradient(135deg, #FFD426, #FDB827)",
          borderRadius: 28,
          padding: "28px 28px 40px",
          boxShadow: "0 12px 40px rgba(253, 184, 39, 0.35)",
        }}
      >
        <Link
          to="/games"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            color: INK,
            textDecoration: "none",
            fontWeight: 700,
            fontSize: 14,
            marginBottom: 14,
          }}
        >
          <ArrowLeft size={16} strokeWidth={2.5} />
          <span>Back to Games Hub</span>
        </Link>

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 22 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 14 }}>
            <h1 style={{ margin: 0, fontSize: 32, fontWeight: 800, letterSpacing: -0.5, color: INK }}>
              Your Game History
            </h1>
            <span
              style={{
                width: 42,
                height: 42,
                borderRadius: "50%",
                background: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
              }}
            >
              <History size={22} color={INK} />
            </span>
          </div>
          <p style={{ margin: "8px 0 0", fontSize: 15, fontWeight: 500, color: "#3F3A1F" }}>
            Track past daily challenge solutions, timings, and XP progress
          </p>
        </div>

        {/* Summary stats */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 14,
            marginBottom: 26,
          }}
        >
          {stats.map((s) => {
            const meta = s.game ? GAME_META[s.game] : null;
            return (
              <div
                key={s.label}
                style={{
                  background: "#fff",
                  borderRadius: 18,
                  padding: "14px 16px",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  boxShadow: "0 4px 14px rgba(0,0,0,0.08)",
                }}
              >
                {meta ? (
                  <Logo
                    src={meta.logo}
                    alt={s.label}
                    size={40}
                    radius={12}
                    letter={meta.letter}
                    color={meta.color}
                  />
                ) : (
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      background: s.bg,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 20,
                      flexShrink: 0,
                    }}
                  >
                    {s.emoji}
                  </div>
                )}
                <div>
                  <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1, color: INK }}>
                    {s.value}
                  </div>
                  <div
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      letterSpacing: 0.6,
                      textTransform: "uppercase",
                      color: "#64748B",
                      marginTop: 2,
                    }}
                  >
                    {s.label}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Recent activity */}
        <div
          style={{
            background: "#fff",
            borderRadius: 24,
            overflow: "hidden",
            boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
          }}
        >
          <div
            style={{
              background: "#0B0B0B",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "20px 24px",
            }}
          >
            <h2 style={{ margin: 0, fontSize: 13, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase" }}>
              Recent Activity
            </h2>
            <span
              style={{
                background: "#FBBF24",
                color: "#0B0B0B",
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: 0.5,
                padding: "4px 12px",
                borderRadius: 999,
                textTransform: "uppercase",
              }}
            >
              {games.length} Games
            </span>
          </div>

          {games.length === 0 ? (
            <div style={{ padding: "40px 24px", textAlign: "center", color: "#64748B", fontSize: 14 }}>
              No games played yet. Finish today's challenge to see it here.
            </div>
          ) : (
            games.map((g, i) => {
              const meta = GAME_META[g.type] || GAME_META.ZIP;
              return (
                <div
                  key={g.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 12,
                    padding: "16px 24px",
                    background: i % 2 === 0 ? "#FFFBEB" : "#fff",
                  }}
                >
                  <Logo
                    src={meta.logo}
                    alt={g.type}
                    size={46}
                    radius={14}
                    letter={meta.letter}
                    color={meta.color}
                  />

                  <div style={{ flex: 1, minWidth: 120 }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: INK }}>{g.type} Game</div>
                    <div style={{ fontSize: 12.5, fontWeight: 500, color: "#64748B", marginTop: 3 }}>
                      📅 {g.date}
                    </div>
                  </div>

                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      background: "#EEF2F7",
                      borderRadius: 999,
                      padding: "6px 12px",
                      fontSize: 14,
                      fontWeight: 800,
                      color: INK,
                    }}
                  >
                    ⏱️ {formatTime(g.seconds)}
                  </span>

                  <span
                    style={{
                      background: "#DCFCE7",
                      color: "#047857",
                      border: "1px solid #86EFAC",
                      borderRadius: 999,
                      padding: "6px 14px",
                      fontSize: 13,
                      fontWeight: 800,
                      whiteSpace: "nowrap",
                    }}
                  >
                    +{g.xp} XP
                  </span>

                  <span
                    aria-label="Completed"
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: "50%",
                      background: "#10B981",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      boxShadow: "0 3px 8px rgba(16,185,129,0.4)",
                    }}
                  >
                    <Check size={16} color="#fff" strokeWidth={3.5} />
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}