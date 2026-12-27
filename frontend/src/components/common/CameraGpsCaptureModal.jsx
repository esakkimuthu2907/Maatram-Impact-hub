// frontend/src/components/common/CameraGpsCaptureModal.jsx
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, MapPin, RefreshCw, SwitchCamera, X } from "lucide-react";

const Y = "#FACC15", INK = "#1F2937";
const btn = { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 999, border: `1.5px solid ${Y}`, background: "#FFF", color: INK, padding: "11px 20px", fontWeight: 800, fontSize: 14, cursor: "pointer" };

export default function CameraGpsCaptureModal({ isOpen, stageLabel, onClose, onCaptureComplete }) {
  const videoRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [cameraError, setCameraError] = useState("");
  const [gps, setGps] = useState(null);
  const [gpsError, setGpsError] = useState("");
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [facing, setFacing] = useState("environment"); // "environment" = back, "user" = front

  const locate = useCallback(() => {
    setGps(null);
    setGpsError("");
    if (!navigator.geolocation) return setGpsError("This browser does not support location.");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setGps({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      (err) => setGpsError(err.code === 1 ? "Location is blocked. Allow it in your browser's site settings, then refresh GPS." : "Could not get your location. Turn on GPS and try again."),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, []);

  useEffect(() => {
    if (isOpen) locate();
  }, [isOpen, locate]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    let media;
    setCameraError("");
    setReady(false);
    setSaving(false);
    (async () => {
      try {
        media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing } }, audio: false });
        if (!active) return media.getTracks().forEach((t) => t.stop());
        setStream(media);
      } catch (err) {
        const reasons = {
          NotAllowedError: "Camera permission is blocked. Set Camera to Allow for this site, then retry.",
          NotFoundError: "No camera was found on this device.",
          NotReadableError: "The camera is busy. Close other apps or tabs using it, then retry.",
        };
        const reason = !window.isSecureContext
          ? "The camera needs an https address or localhost."
          : reasons[err.name] || `Camera could not start (${err.name}).`;
        if (active) setCameraError(reason);
      }
    })();
    return () => {
      active = false;
      media?.getTracks().forEach((t) => t.stop());
      setStream(null);
    };
  }, [isOpen, attempt, facing]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  if (!isOpen) return null;

  const capture = async () => {
    const video = videoRef.current;
    const scale = Math.min(1, 1280 / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth * scale;
    canvas.height = video.videoHeight * scale;
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    setSaving(true);
    await onCaptureComplete({ ...gps, imageData: canvas.toDataURL("image/jpeg", 0.8), capturedAt: new Date().toISOString() });
    setSaving(false);
  };

  const canCapture = ready && stream && gps && !saving;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 4000, background: "rgba(31,41,55,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 14 }}>
      <div style={{ width: "100%", maxWidth: 600, maxHeight: "94vh", overflow: "hidden", display: "flex", flexDirection: "column", background: "#FFF", color: INK, borderRadius: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "18px 22px", background: "linear-gradient(110deg, #FDE047, #FBBF24)" }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, display: "flex", alignItems: "center", gap: 10 }}><Camera size={22} /> {stageLabel}</h3>
          <button type="button" aria-label="Close" onClick={onClose} style={{ ...btn, border: "none", padding: 8 }}><X size={18} /></button>
        </div>

        <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12, overflowY: "auto", minHeight: 0 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "12px 14px", borderRadius: 14, background: gpsError ? "#FEF2F2" : "#FEFCE8", border: `1.5px solid ${gpsError ? "#FCA5A5" : "#FDE68A"}` }}>
            <span style={{ flex: "1 1 220px", fontSize: 13, fontWeight: 700, color: gpsError ? "#B91C1C" : INK }}>
              {gpsError || (gps ? `Location found: ${gps.lat.toFixed(5)}, ${gps.lng.toFixed(5)}` : "Finding your location...")}
            </span>
            <button type="button" onClick={locate} style={{ ...btn, padding: "7px 14px", fontSize: 12.5 }}><MapPin size={14} /> Refresh GPS</button>
          </div>

          <div style={{ height: "min(42vh, 380px)", flexShrink: 0, borderRadius: 18, border: `3px solid ${Y}`, background: "#FFFDF0", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {cameraError ? (
              <div style={{ textAlign: "center", padding: 24, fontWeight: 700, fontSize: 14 }}>
                <Camera size={40} color="#CA8A04" />
                <p>{cameraError}</p>
              </div>
            ) : (
              <video ref={videoRef} autoPlay playsInline muted onLoadedMetadata={() => setReady(true)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            )}
          </div>

          <p style={{ margin: 0, textAlign: "center", fontSize: 12.5, color: "#6B7280" }}>Live camera capture only. Gallery uploads are not allowed here.</p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button type="button" onClick={() => setAttempt((n) => n + 1)} style={btn}><RefreshCw size={16} /> Retry Camera</button>
            <button type="button" disabled={saving} onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} style={btn}>
              <SwitchCamera size={16} /> {facing === "user" ? "Use Back Camera" : "Use Front Camera"}
            </button>
            <button type="button" onClick={capture} disabled={!canCapture} style={{ ...btn, flex: "1 1 240px", border: "none", background: "#111", color: "#FFF", opacity: canCapture ? 1 : 0.55, cursor: canCapture ? "pointer" : "not-allowed" }}>
              <Camera size={17} /> {saving ? "Saving..." : "Capture & Save GPS Photo"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}