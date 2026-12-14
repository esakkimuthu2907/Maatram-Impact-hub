// frontend/src/pages/student/ProfilePage.jsx
// Maatram — Volunteer profile (yellow / white / black theme)
import React, { useState, useEffect } from "react";
import {
  Mail,
  Phone,
  GraduationCap,
  Award,
  Clock,
  Camera,
  Edit3,
  X,
  Check,
  Star,
  Crown,
  CalendarCheck,
} from "lucide-react";

import { useApp } from "../../context/AppContext";
import { usersAPI } from "../../api/usersAPI";
import { adminAPI } from "../../api/adminAPI";
import "./ProfilePage.css";

// 6 Tier System: 100 Bronze, 250 Silver, 500 Gold, 1000 Diamond, 1500 Platinum, 2000 Green Gem
const TIERS_CONFIG = [
  { tier: "Bronze", name: "Bronze Volunteer", minPoints: 0, targetPoints: 100, color: "#0A6FD8", milestoneLabel: "100+ pts" },
  { tier: "Silver", name: "Silver Volunteer", minPoints: 100, targetPoints: 250, color: "#94A3B8", milestoneLabel: "250+ pts" },
  { tier: "Gold", name: "Gold Volunteer", minPoints: 250, targetPoints: 500, color: "#EAB308", milestoneLabel: "500+ pts" },
  { tier: "Diamond", name: "Diamond Volunteer", minPoints: 500, targetPoints: 1000, color: "#06B6D4", milestoneLabel: "1000+ pts" },
  { tier: "Platinum", name: "Platinum Volunteer", minPoints: 1000, targetPoints: 1500, color: "#6366F1", milestoneLabel: "1500+ pts" },
  { tier: "Green Gem", name: "Green Gem Volunteer", minPoints: 1500, targetPoints: 2000, color: "#10B981", milestoneLabel: "2000+ pts" },
];

const TABS = [
  { key: "overview", label: "Overview & Bio" },
  { key: "points_ledger", label: "Points Ledger" },
];

export default function ProfilePage() {
  const { user, updateProfile, showToast } = useApp();

  const currentUser = user || {
    name: "Student Volunteer",
    fullName: "Student Volunteer",
    id: "MAA001",
    applicationId: "MAA001",
    college: "",
    department: "",
    role: "student",
    points: 0,
    totalHours: 0,
    eventsJoined: 0,
    completedEventsCount: 0,
    badgesEarned: 0,
  };

  const displayName = currentUser.name || currentUser.fullName || "Student Volunteer";

  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState("overview"); // overview, points_ledger
  const [pointsHistory, setPointsHistory] = useState([]);

  const [editForm, setEditForm] = useState({
    name: displayName,
    college: currentUser.college || "Anna University, Chennai",
    department: currentUser.department || "Information Technology",
    phone: currentUser.phone || "+91 9876543210",
    bio: currentUser.bio || "Passionate student volunteer enthusiastic about education outreach.",
    skills: Array.isArray(currentUser.skills) ? currentUser.skills.join(", ") : currentUser.skills || "",
  });

  // Fetch points history & grading tiers from API
  useEffect(() => {
    const fetchData = async () => {
      try {
        const pRes = await usersAPI.getPointsHistory();
        if (pRes && pRes.data) {
          setPointsHistory(pRes.data);
        }
        // grading levels are loaded to keep the server data warm (tiers are configured locally)
        await adminAPI.getGradingLevels();
      } catch (err) {
        console.warn("Profile data fetch notice:", err.message);
      }
    };
    fetchData();
  }, []);

  /* ─── Tier maths ─────────────────────────────────────────────────────── */
  const userPoints = Number(currentUser.points) || 0;

  let currentTier = TIERS_CONFIG[0];
  let nextTier = TIERS_CONFIG[1];
  for (let i = 0; i < TIERS_CONFIG.length; i++) {
    if (userPoints >= TIERS_CONFIG[i].minPoints) {
      currentTier = TIERS_CONFIG[i];
      nextTier = TIERS_CONFIG[i + 1] || null;
    }
  }

  const targetPts = nextTier ? nextTier.minPoints : currentTier.targetPoints;
  const pointsNeeded = Math.max(0, targetPts - userPoints);

  // Fill percent across the 6-milestone scale (0 to 2000 pts)
  const calculateTrackFill = (pts) => {
    const p = Math.max(0, pts);
    const segW = 100 / TIERS_CONFIG.length;
    for (let i = 0; i < TIERS_CONFIG.length; i++) {
      const min = TIERS_CONFIG[i].minPoints;
      const max = TIERS_CONFIG[i].targetPoints;
      if (p < max) {
        const ratio = (p - min) / (max - min);
        return Math.min(100, Math.max(0, i * segW + ratio * segW));
      }
    }
    return 100;
  };
  const progressPercent = calculateTrackFill(userPoints);

  /* ─── Handlers ───────────────────────────────────────────────────────── */
  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        showToast("Image size must be under 2MB", "error");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          await updateProfile({ avatar: reader.result });
          showToast("Profile photo permanently saved to database!");
        } catch (err) {
          showToast(err.message || "Failed to save photo", "error");
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    const skillsArray = editForm.skills
      ? typeof editForm.skills === "string"
        ? editForm.skills.split(",").map((s) => s.trim()).filter(Boolean)
        : editForm.skills
      : [];

    const updates = {
      name: editForm.name.trim(),
      fullName: editForm.name.trim(),
      college: editForm.college.trim(),
      department: editForm.department.trim(),
      phone: editForm.phone.trim(),
      bio: editForm.bio.trim(),
      skills: skillsArray,
    };

    updateProfile(updates);
    showToast("Profile saved successfully!");
    setIsEditing(false);
  };

  const skillsList = Array.isArray(currentUser.skills)
    ? currentUser.skills
    : typeof currentUser.skills === "string" && currentUser.skills.trim()
      ? currentUser.skills.split(",").map((s) => s.trim()).filter(Boolean)
      : ["Mentoring", "Public Speaking", "Event Coordination"];

  const completedEvents = currentUser.completedEventsCount || currentUser.eventsJoined || 0;

  /* ══════════════════════════════════════════════════════════════════════
     RENDER
  ══════════════════════════════════════════════════════════════════════ */
  return (
    <div className="pf-page">
      {/* ── HERO ─────────────────────────────────────────────────────── */}
      <section className="pf-hero">
        <div className="pf-cover">
          <span className="pf-cover-tag">
            <Crown size={13} /> {currentTier.name}
          </span>
        </div>

        <div className="pf-hero-body">
          <div className="pf-avatar-wrap">
            {currentUser.avatar ? (
              <img src={currentUser.avatar} alt={displayName} className="pf-avatar" />
            ) : (
              <div className="pf-avatar pf-avatar-fallback">{displayName[0]?.toUpperCase()}</div>
            )}
            <label className="pf-avatar-btn" title="Update Profile Photo">
              <Camera size={15} />
              <input type="file" accept="image/*" onChange={handleAvatarChange} />
            </label>
          </div>

          <div className="pf-identity">
            <div className="pf-name-row">
              <h1>{displayName}</h1>
              <span className="pf-id-pill">{currentUser.applicationId || currentUser.id || "MAA001"}</span>
            </div>

            <p className="pf-college">
              <GraduationCap size={16} />
              {[currentUser.department, currentUser.college].filter(Boolean).join(" • ") || "Maatram Volunteer"}
            </p>

            <div className="pf-contacts">
              {currentUser.email && (
                <span className="pf-contact-mail">
                  <Mail size={15} /> {currentUser.email}
                </span>
              )}
              <span className="pf-contact-phone">
                <Phone size={15} /> {currentUser.phone || "+91 9876543210"}
              </span>
            </div>
          </div>

          <button type="button" className="pf-btn pf-btn-yellow" onClick={() => setIsEditing((p) => !p)}>
            {isEditing ? (
              <>
                <X size={15} /> Cancel Edit
              </>
            ) : (
              <>
                <Edit3 size={15} /> Edit Profile
              </>
            )}
          </button>
        </div>
      </section>

      {/* ── STAT CARDS ───────────────────────────────────────────────── */}
      <section className="pf-stats">
        <div className="pf-stat pf-stat-feature">
          <span className="pf-stat-ico">
            <Star size={20} />
          </span>
          <div>
            <strong>{userPoints}</strong>
            <span>Volunteering Points</span>
          </div>
        </div>
        <div className="pf-stat pf-stat-feature">
          <span className="pf-stat-ico">
            <Award size={20} />
          </span>
          <div>
            <strong>{currentUser.badgesEarned || 1}</strong>
            <span>Badges Earned</span>
          </div>
        </div>
        <div className="pf-stat pf-stat-feature">
          <span className="pf-stat-ico">
            <CalendarCheck size={20} />
          </span>
          <div>
            <strong>{completedEvents}</strong>
            <span>Completed Events</span>
          </div>
        </div>
        <div className="pf-stat pf-stat-feature">
          <span className="pf-stat-ico">
            <Clock size={20} />
          </span>
          <div>
            <strong>{currentUser.totalHours || 0}h</strong>
            <span>Service Hours</span>
          </div>
        </div>
      </section>

      {/* ── TIER PROGRESS ────────────────────────────────────────────── */}
      <section className="pf-card pf-tier">
        <div className="pf-tier-top">
          <div>
            <h3>
              Volunteer Ranking: <em style={{ color: currentTier.color }}>{currentTier.name}</em>
            </h3>
            <p>
              {nextTier
                ? `${pointsNeeded} points needed to reach ${nextTier.name}`
                : "You have achieved the highest Green Gem Volunteer ranking!"}
            </p>
          </div>
          <span className="pf-tier-pts">
            {userPoints} <small>/ {targetPts} pts</small>
          </span>
        </div>

        <div className="pf-track">
          <div className="pf-track-fill" style={{ width: `${progressPercent}%` }} />
        </div>

        <div className="pf-tier-row">
          {TIERS_CONFIG.map((t) => {
            const reached = userPoints >= t.minPoints;
            return (
              <div key={t.tier} className={`pf-tier-node ${reached ? "reached" : ""}`}>
                <span className="pf-tier-dot" style={reached ? { background: t.color, borderColor: t.color } : undefined}>
                  {reached && <Check size={11} />}
                </span>
                <b>{t.tier}</b>
                <small>{t.milestoneLabel}</small>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── EDIT FORM ────────────────────────────────────────────────── */}
      {isEditing && (
        <section className="pf-card pf-edit">
          <div className="pf-card-head">
            <h3>Edit Volunteer Profile</h3>
            <span>Keep your details up to date</span>
          </div>
          <form onSubmit={handleSaveProfile} className="pf-form">
            <div className="pf-field">
              <label>Full Name</label>
              <input
                type="text"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                required
              />
            </div>
            <div className="pf-field">
              <label>Phone Number</label>
              <input
                type="text"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              />
            </div>
            <div className="pf-field">
              <label>College / Institution</label>
              <input
                type="text"
                value={editForm.college}
                onChange={(e) => setEditForm({ ...editForm, college: e.target.value })}
                required
              />
            </div>
            <div className="pf-field">
              <label>Department</label>
              <input
                type="text"
                value={editForm.department}
                onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
              />
            </div>
            <div className="pf-field pf-span">
              <label>Short Bio</label>
              <textarea
                rows={3}
                value={editForm.bio}
                onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
              />
            </div>
            <div className="pf-field pf-span">
              <label>Skills &amp; Interests (comma-separated)</label>
              <input
                type="text"
                value={editForm.skills}
                onChange={(e) => setEditForm({ ...editForm, skills: e.target.value })}
              />
            </div>
            <div className="pf-form-actions pf-span">
              <button type="button" className="pf-btn pf-btn-ghost" onClick={() => setIsEditing(false)}>
                Cancel
              </button>
              <button type="submit" className="pf-btn pf-btn-yellow">
                <Check size={15} /> Save Changes
              </button>
            </div>
          </form>
        </section>
      )}

      {/* ── TABS ─────────────────────────────────────────────────────── */}
      <div className="pf-tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={activeTab === t.key}
            className={`pf-tab ${activeTab === t.key ? "active" : ""}`}
            onClick={() => setActiveTab(t.key)}
          >
            {t.label}
            {t.key === "points_ledger" && <span className="pf-tab-count">{pointsHistory.length}</span>}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW ─────────────────────────────────────────────────── */}
      {activeTab === "overview" && (
        <div className="pf-grid">
          <section className="pf-card">
            <div className="pf-card-head">
              <h3>About Me</h3>
            </div>
            <div className="pf-bio">
              <p>{currentUser.bio || "Passionate student volunteer enthusiastic about education outreach."}</p>
            </div>

            <h4 className="pf-sub">Skills &amp; Expertise</h4>
            <div className="pf-chips">
              {skillsList.map((skill, idx) => (
                <span key={`${skill}-${idx}`} className="pf-chip">
                  {skill}
                </span>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ── POINTS LEDGER ────────────────────────────────────────────── */}
      {activeTab === "points_ledger" && (
        <section className="pf-card pf-flush">
          <div className="pf-card-head pf-pad">
            <h3>Complete Points Transaction History</h3>
            <span>Verified ledger of points earned from completed drives and official coordinator remarks.</span>
          </div>

          <div className="pf-table-wrap">
            <table className="pf-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Event / Context</th>
                  <th>Points</th>
                  <th>Reason</th>
                  <th>Admin Remarks</th>
                </tr>
              </thead>
              <tbody>
                {pointsHistory.length > 0 ? (
                  pointsHistory.map((tx) => {
                    const debit = tx.type === "DEBIT" || tx.points < 0;
                    return (
                      <tr key={tx._id || tx.id}>
                        <td>{new Date(tx.date || tx.createdAt).toLocaleDateString()}</td>
                        <td>
                          <strong>{tx.eventName || "Volunteering Activity"}</strong>
                        </td>
                        <td>
                          <span className={`pf-pts ${debit ? "neg" : "pos"}`}>
                            {debit ? `${tx.points}` : `+${tx.points}`} pts
                          </span>
                        </td>
                        <td>{tx.reason}</td>
                        <td className="pf-muted">{tx.adminRemarks || "Verified"}</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="pf-empty">
                      No points transactions recorded yet. Join and complete volunteering drives to earn points!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}