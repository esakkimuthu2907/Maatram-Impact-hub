// frontend/src/pages/student/OpportunityDetailPage.jsx
// Maatram — Event details (yellow / white theme, live location map)
import React, { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  ShieldCheck,
  Star,
  Wifi,
  Users,
  Info,
  CalendarDays,
  MapPin,
  Phone,
  Mail,
  MessageCircle,
  Navigation,
  ExternalLink,
  Check,
  Bookmark,
  Share2,
  QrCode,
  FileText,
  CheckCircle2,
  Sparkles,
  Send,
  Leaf,
} from "lucide-react";

import { useApp } from "../../context/AppContext";
import { eventsAPI } from "../../api/eventsAPI";
import "./OpportunitiesPage.css";
import "./OpportunityDetailPage.css";

/* ── helpers ─────────────────────────────────────────────────────────── */
const initialsOf = (name = "") =>
  name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "MC";

/* Map links from coordinates (if the event has them) or from the venue text */
const getMapInfo = (opp) => {
  const lat = opp?.latitude ?? opp?.lat ?? opp?.coordinates?.lat ?? opp?.coordinates?.latitude;
  const lng = opp?.longitude ?? opp?.lng ?? opp?.coordinates?.lng ?? opp?.coordinates?.longitude;
  const hasCoords = lat !== undefined && lat !== null && lng !== undefined && lng !== null;
  const query = hasCoords ? `${lat},${lng}` : opp?.location || "Chennai, Tamil Nadu";
  const q = encodeURIComponent(query);
  return {
    embed: `https://maps.google.com/maps?q=${q}&z=15&output=embed`,
    open: `https://www.google.com/maps/search/?api=1&query=${q}`,
    directions: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
  };
};

function SectionHead({ no, title, icon: Icon }) {
  return (
    <div className="evd-sec-head">
      <span className="evd-sec-no">{no}</span>
      <h2>{title}</h2>
      <span className="evd-sec-line" />
      {Icon && <Icon size={17} className="evd-sec-ico" />}
    </div>
  );
}

export default function OpportunityDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    user,
    opportunities = [],
    applications = [],
    bookmarks = [],
    toggleBookmark,
    showToast,
    openQRAttendance,
    openLinkedInShare,
    openCertificate,
  } = useApp();

  const [copiedLink, setCopiedLink] = useState(false);
  const [eventDetails, setEventDetails] = useState(null);
  const [volunteers, setVolunteers] = useState([]);

  // Feedback form
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState("");

  // Load detailed event data & registered cohort
  const loadFullEvent = async () => {
    try {
      const res = await eventsAPI.getById(id);
      if (res && res.data) {
        setEventDetails(res.data);
        setVolunteers(res.data.registeredVolunteers || []);
      }
    } catch (err) {
      console.warn("Event detail fetch error:", err.message);
    }
  };

  useEffect(() => {
    loadFullEvent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const opp = eventDetails || opportunities.find((o) => o.id === id || o._id === id);

  /* ─── Loading ─────────────────────────────────────────────────────────── */
  if (!opp) {
    return (
      <div className="evd-page">
        <button type="button" className="evd-back" onClick={() => navigate("/opportunities")}>
          <ArrowLeft size={16} /> Back to Catalog
        </button>
        <div className="evd-loading">
          <div className="evd-loading-ico">
            <Sparkles size={28} />
          </div>
          <h2>Loading Event Details...</h2>
          <p>Retrieving drive logistics and volunteer cohort data.</p>
        </div>
      </div>
    );
  }

  const oppId = opp.id || opp._id;
  const bookmarked = (bookmarks || []).includes(oppId);

  // Current student's registration
  const myApp =
    (volunteers || []).find(
      (app) =>
        (app.userId === user?.id ||
          app.userId === user?._id ||
          app.applicationId === user?.applicationId) &&
        app.status !== "Cancelled"
    ) ||
    applications.find(
      (a) => (a.opportunityId === oppId || a.opportunityId?._id === oppId) && a.status !== "Cancelled"
    );

  const isApproved = myApp?.status === "Approved";
  const isCompleted = myApp?.status === "Completed";

  // Slots
  const needed = Number(opp.volunteersNeeded) || 10;
  const available = Number(opp.slotsAvailable) || 0;
  const filled = Math.max(0, needed - available);
  const fillRatio = Math.min(100, Math.round((filled / needed) * 100));

  // Coordinator (only real data, sensible fallbacks)
  const coordName = opp.coordinatorName || opp.contactName || "Event Coordinator";
  const coordPhone = opp.coordinatorPhone || opp.contactPhone || "";
  const coordEmail = opp.contactEmail || "coordinator@maatramfoundation.org";
  const whatsappLink = opp.whatsappLink || opp.whatsappGroup || "";

  // Agenda & checklist come only from what the admin entered when posting the event
  const agenda = Array.isArray(opp.agenda)
    ? opp.agenda
      .filter((a) => a && a.title)
      .map((a) => ({ time: a.time, title: a.title, desc: a.description || a.desc || "" }))
    : [];
  const bringList = Array.isArray(opp.whatToBring) ? opp.whatToBring.filter(Boolean) : [];

  const venue = opp.location || "Chennai, Tamil Nadu";
  const map = getMapInfo(opp);

  const skillTags = (Array.isArray(opp.skills) ? opp.skills : typeof opp.skills === "string" ? opp.skills.split(",") : [])
    .map((s) => String(s).trim())
    .filter(Boolean);

  /* ── handlers ─────────────────────────────────────────────────────── */
  const handleCopyShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    showToast?.("Drive link copied to clipboard!");
    setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleSubmitFeedback = () => {
    if (!rating) {
      showToast?.("Please choose a star rating first.", "error");
      return;
    }
    showToast?.("Thank you! Your feedback has been submitted.");
    setRating(0);
    setFeedbackText("");
  };

  // Section numbers (agenda is optional, so number dynamically)
  let secNo = 0;
  const nextNo = () => String(++secNo).padStart(2, "0");

  return (
    <div className="evd-page">
      {/* ─── BACK ───────────────────────────────────────────────────── */}
      <button type="button" className="evd-backbtn" onClick={() => navigate(-1)}>
        <ArrowLeft size={18} /> Back
      </button>

      {/* ─── HERO BANNER (short) ────────────────────────────────────── */}
      <header className="evd-hero">
        <div className="evd-hero-text">
          <div className="evd-hero-title-row">
            <h1>{opp.title}</h1>
            {opp.category && <span className="evd-badge dark">{opp.category}</span>}
          </div>
        </div>

        <div className="evd-hero-actions">
          <button
            type="button"
            className={`evd-icon-btn ${bookmarked ? "on" : ""}`}
            onClick={() => toggleBookmark(oppId)}
            title={bookmarked ? "Saved in bookmarks" : "Save to bookmarks"}
          >
            <Bookmark size={18} fill={bookmarked ? "#1F2937" : "none"} />
          </button>
          <button type="button" className="evd-icon-btn" onClick={handleCopyShare} title="Share drive link">
            {copiedLink ? <Check size={18} color="#15803D" /> : <Share2 size={18} />}
          </button>
        </div>
      </header>

      {/* ─── KEY FACTS ──────────────────────────────────────────────── */}
      <section className="evd-facts">
        <div className="evd-fact">
          <span className="evd-fact-ico blue"><Calendar size={22} /></span>
          <div><small>DATE</small><b>{opp.date}</b></div>
        </div>
        <div className="evd-fact">
          <span className="evd-fact-ico orange"><Clock size={22} /></span>
          <div><small>EVENT TIME</small><b>{opp.time || "09:00 AM – 01:00 PM"}</b></div>
        </div>
        <div className="evd-fact">
          <span className="evd-fact-ico red"><MapPin size={22} /></span>
          <div><small>VENUE</small><b className="wrap">{venue}</b></div>
        </div>
        <div className="evd-fact">
          <span className="evd-fact-ico green"><ShieldCheck size={22} /></span>
          <div><small>HOURS</small><b>{opp.durationHours || 4} Hours</b></div>
        </div>
        <div className="evd-fact">
          <span className="evd-fact-ico purple"><Star size={22} /></span>
          <div><small>POINTS</small><b>{opp.points || 50} Points</b></div>
        </div>
        <div className="evd-fact">
          <span className="evd-fact-ico teal"><Wifi size={22} /></span>
          <div><small>EVENT TYPE</small><b>{opp.mode || "Offline"}</b></div>
        </div>
      </section>

      {/* ─── MAIN GRID ──────────────────────────────────────────────── */}
      <div className="evd-grid">
        {/* ═══════ LEFT: CONTENT ═══════ */}
        <div className="evd-main">
          {/* 01 ABOUT */}
          <section className="evd-card">
            <SectionHead no={nextNo()} title="About this Event" icon={Info} />
            <p className="evd-about">
              {opp.description ||
                "Join us for this volunteering drive and contribute to the community. This event is open to all interested students who care about making a difference."}
            </p>
            <div className="evd-callout">
              <Leaf size={15} /> Together, we can make a difference!
            </div>
            {skillTags.length > 0 && (
              <div className="evd-tags">
                {skillTags.map((s) => (
                  <span key={s} className="evd-tag soft">{s}</span>
                ))}
              </div>
            )}
          </section>

          {/* 02 EVENT TEAM */}
          <section className="evd-card">
            <SectionHead no={nextNo()} title="Event Team" icon={Users} />
            <div className={`evd-team-grid ${whatsappLink ? "" : "single"}`}>
              <div className="evd-coord">
                <small className="evd-label">COORDINATOR</small>
                <div className="evd-coord-row">
                  <span className="evd-avatar">{initialsOf(coordName)}</span>
                  <div>
                    <strong>{coordName}</strong>
                    {coordPhone && <p><Phone size={12} /> {coordPhone}</p>}
                    <p><Mail size={12} /> <a href={`mailto:${coordEmail}`}>{coordEmail}</a></p>
                  </div>
                </div>
              </div>

              {whatsappLink && (
                <div className="evd-whatsapp">
                  <small className="evd-label">WHATSAPP GROUP</small>
                  <div className="evd-wa-row">
                    <span className="evd-wa-ico"><MessageCircle size={18} /></span>
                    <strong>Join our event group for updates!</strong>
                  </div>
                  <a href={whatsappLink} target="_blank" rel="noreferrer" className="evd-wa-btn">
                    Join Group <ArrowRight size={14} />
                  </a>
                </div>
              )}
            </div>
          </section>

          {/* 03 AGENDA (only if the admin entered one) */}
          {agenda.length > 0 && (
            <section className="evd-card">
              <SectionHead no={nextNo()} title="Event Agenda — Start to End" icon={CalendarDays} />
              <ol className="evd-agenda">
                {agenda.map((item, idx) => (
                  <li key={idx} className={idx === agenda.length - 1 ? "last" : ""}>
                    <span className="evd-time">{item.time}</span>
                    <span className="evd-node" />
                    <div className="evd-agenda-box">
                      <strong>{item.title}</strong>
                      {item.desc && <p>{item.desc}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* 04 LIVE LOCATION */}
          <section className="evd-card">
            <SectionHead no={nextNo()} title="Live Location" icon={MapPin} />

            <div className="evd-map">
              <iframe
                title="Event venue map"
                src={map.embed}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>

            <div className="evd-venue-row">
              <span className="evd-venue-ico"><MapPin size={18} /></span>
              <div className="evd-venue-text">
                <strong>Official Venue</strong>
                <small>{venue}</small>
              </div>
              <a className="evd-btn-light" href={map.open} target="_blank" rel="noreferrer">
                View on Map <ExternalLink size={12} />
              </a>
              <a className="evd-btn-dark" href={map.directions} target="_blank" rel="noreferrer">
                <Navigation size={13} /> Get Directions
              </a>
            </div>

            {bringList.length > 0 && (
              <>
                <small className="evd-label evd-bring-label">WHAT TO BRING</small>
                <div className="evd-bring-grid">
                  {bringList.map((item) => (
                    <div key={item} className="evd-bring-item">
                      <span className="evd-bring-check"><Check size={13} /></span> {item}
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* 05 FEEDBACK */}
          <section className="evd-card">
            <SectionHead no={nextNo()} title="Feedback" icon={Star} />
            <p className="evd-fb-lead">Share your experience about this event</p>
            <div className="evd-stars" onMouseLeave={() => setHoverRating(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className="evd-star"
                  onMouseEnter={() => setHoverRating(n)}
                  onClick={() => setRating(n)}
                  aria-label={`${n} star${n > 1 ? "s" : ""}`}
                >
                  <Star
                    size={30}
                    color={(hoverRating || rating) >= n ? "#EAB308" : "#CBD5E1"}
                    fill={(hoverRating || rating) >= n ? "#FACC15" : "none"}
                  />
                </button>
              ))}
            </div>
            <textarea
              className="evd-fb-text"
              rows={4}
              placeholder="Your feedback..."
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
            />
            <div className="evd-fb-foot">
              <button type="button" className="evd-btn-primary" onClick={handleSubmitFeedback}>
                <Send size={14} /> Submit Feedback
              </button>
            </div>
          </section>
        </div>

        {/* ═══════ RIGHT: STICKY SIDEBAR ═══════ */}
        <aside className="evd-side">
          {/* Join this drive */}
          <section className="evd-card evd-join">
            <h3>Join this Drive</h3>

            <div className="evd-slots-row">
              <span className={`evd-slots-num ${available <= 2 ? "low" : ""}`}>{available}</span>
              <div>
                <strong>slots left</strong>
                <small>{filled} of {needed} volunteers joined</small>
              </div>
            </div>

            <div className="evd-meter">
              <div
                className={`evd-meter-fill ${available <= 2 ? "low" : ""}`}
                style={{ width: `${fillRatio}%` }}
              />
            </div>

            <div className="evd-deadline">
              <span><CalendarDays size={14} /> Deadline{opp.deadline ? `: ${opp.deadline}` : ""}</span>
              <em className={available > 0 ? "open" : "closed"}>{available > 0 ? "Open" : "Full"}</em>
            </div>

            {myApp ? (
              <div className="evd-mystatus">
                <div className="evd-mystatus-top">
                  <CheckCircle2 size={18} />
                  <strong>You are registered</strong>
                  <span className={`evd-pill ${String(myApp.status).toLowerCase()}`}>{myApp.status}</span>
                </div>
                <div className="evd-mystatus-meta">
                  Slot: <b>{myApp.slotName || "Standard Slot"}</b>
                  <br />
                  Ref: <code>{myApp.referenceId || "MAT-REF"}</code>
                </div>
                <div className="evd-mystatus-actions">
                  {isApproved && (
                    <button type="button" className="evd-btn-primary evd-btn-block" onClick={() => openQRAttendance(opp)}>
                      <QrCode size={15} /> Check-in with QR Code
                    </button>
                  )}
                  {isCompleted && (
                    <>
                      <button
                        type="button"
                        className="evd-btn-primary evd-btn-block"
                        onClick={() =>
                          openCertificate({
                            volunteerName: user?.fullName,
                            eventTitle: opp.title,
                            eventCategory: opp.category,
                            verifiedHours: opp.durationHours || 4,
                            pointsAwarded: opp.points || 50,
                            certificateId: `MF-CERT-2026-${Math.floor(1000 + Math.random() * 9000)}`,
                          })
                        }
                      >
                        <FileText size={15} /> View Certificate
                      </button>
                      <button
                        type="button"
                        className="evd-btn-linkedin evd-btn-block"
                        onClick={() =>
                          openLinkedInShare({
                            volunteerName: user?.fullName,
                            eventTitle: opp.title,
                            hours: opp.durationHours || 4,
                            category: opp.category,
                          })
                        }
                      >
                        <Share2 size={15} /> Share to LinkedIn
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <Link to={`/opportunities/${oppId}/apply`} className="evd-btn-primary evd-btn-block evd-btn-lg">
                Register Now <ArrowRight size={16} />
              </Link>
            )}
          </section>

          {/* Quick venue card */}
          <section className="evd-card evd-quick">
            <h4><MapPin size={15} /> Venue</h4>
            <p>{venue}</p>
            <a className="evd-btn-dark evd-btn-block" href={map.directions} target="_blank" rel="noreferrer">
              <Navigation size={14} /> Get Directions
            </a>
          </section>

          {/* Share card */}
          <section className="evd-card evd-quick">
            <h4><Share2 size={15} /> Share this drive</h4>
            <p>Invite your friends to volunteer with you.</p>
            <button type="button" className="evd-btn-light evd-btn-block" onClick={handleCopyShare}>
              {copiedLink ? <><Check size={14} /> Link copied</> : <><Share2 size={14} /> Copy drive link</>}
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}