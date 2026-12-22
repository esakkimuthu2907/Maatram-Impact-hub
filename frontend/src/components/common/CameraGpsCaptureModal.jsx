import React, { useEffect, useRef, useState } from "react";
import { Camera, MapPin, X, RefreshCw, CheckCircle2, AlertTriangle } from "lucide-react";

export default function CameraGpsCaptureModal({
  isOpen,
  stageLabel,
  onClose,
  onCaptureComplete,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const [gps, setGps] = useState(null);
  const [gpsError, setGpsError] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);
  const [capturing, setCapturing] = useState(false);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  const fetchGps = () => {
    if (!navigator.geolocation) {
      setGpsError("GPS geolocation is not supported on this device.");
      return;
    }
    setGpsLoading(true);
    setGpsError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 0),
        });
        setGpsLoading(false);
      },
      (err) => {
        setGpsLoading(false);
        setGpsError(
          err.code === 1
            ? "Location permission denied. Please enable GPS permission to capture visit photos."
            : "Unable to get GPS fix. Move outdoors or enable Location Services and retry."
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const startCamera = async () => {
    setCameraError("");
    setCameraReady(false);
    stopStream();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Live camera preview is unavailable here. Use the Camera Capture button below.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
        setCameraReady(true);
      }
    } catch (err) {
      setCameraError("Camera access blocked or unavailable. Allow camera permission or use the Camera Capture button below.");
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopStream();
      return;
    }
    fetchGps();
    startCamera();
    return () => stopStream();
  }, [isOpen]);

  if (!isOpen) return null;

  const stampAndFinish = (sourceEl, srcW, srcH) => {
    const coords = gps || { lat: 0, lng: 0, accuracy: 0 };
    const maxW = 960;
    const scale = srcW > maxW ? maxW / srcW : 1;
    const w = Math.max(320, Math.round(srcW * scale));
    const h = Math.max(240, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(sourceEl, 0, 0, w, h);

    // Subtle GPS & timestamp watermark bar
    const barH = 44;
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(0, h - barH, w, barH);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 13px sans-serif";
    const ts = new Date().toLocaleString("en-IN");
    const gpsText = `GPS: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)} (±${coords.accuracy}m)  |  ${stageLabel}  |  ${ts}`;
    ctx.fillText(gpsText, 12, h - 17, w - 24);

    const imageData = canvas.toDataURL("image/jpeg", 0.78);
    stopStream();
    onCaptureComplete({
      imageData,
      lat: coords.lat,
      lng: coords.lng,
      accuracy: coords.accuracy,
      addressLabel: `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`,
    });
  };

  const handleLiveCapture = async () => {
    if (!gps) {
      setGpsError("Waiting for GPS coordinates before capturing.");
      fetchGps();
      return;
    }
    if (!videoRef.current || !cameraReady) return;
    setCapturing(true);
    try {
      const v = videoRef.current;
      stampAndFinish(v, v.videoWidth || 960, v.videoHeight || 720);
    } finally {
      setCapturing(false);
    }
  };

  const handleCameraInputFallback = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!gps) {
      setGpsError("Please wait for GPS location before capturing.");
      fetchGps();
      return;
    }
    setCapturing(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        stampAndFinish(img, img.width, img.height);
        setCapturing(false);
      };
      img.onerror = () => setCapturing(false);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 4000,
        background: "rgba(15, 23, 42, 0.72)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 500,
          background: "#FFFFFF",
          borderRadius: 18,
          overflow: "hidden",
          boxShadow: "0 24px 60px rgba(15, 23, 42, 0.35)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "14px 18px",
            background: "#EFF6FF",
            borderBottom: "1px solid #DBEAFE",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, color: "#1E3A8A", fontSize: 15 }}>
            <Camera size={18} color="#2563EB" />
            <span>{stageLabel} — Live Camera + GPS</span>
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            style={{ background: "none", border: "none", cursor: "pointer", color: "#475569" }}
          >
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: 16 }}>
          {/* GPS Status Bar */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              padding: "9px 12px",
              borderRadius: 10,
              marginBottom: 12,
              background: gps ? "#F0FDF4" : "#FEF2F2",
              border: `1px solid ${gps ? "#BBF7D0" : "#FECACA"}`,
              fontSize: 12.5,
              fontWeight: 600,
              color: gps ? "#166534" : "#B91C1C",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {gps ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
              <span>
                {gpsLoading
                  ? "Fetching GPS coordinates..."
                  : gps
                  ? `GPS Locked: ${gps.lat.toFixed(5)}, ${gps.lng.toFixed(5)} (±${gps.accuracy}m)`
                  : gpsError || "GPS location required"}
              </span>
            </div>
            <button
              type="button"
              onClick={fetchGps}
              style={{
                background: "#FFFFFF",
                border: "1px solid #CBD5E1",
                borderRadius: 6,
                padding: "4px 8px",
                fontSize: 11.5,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <MapPin size={12} /> Refresh GPS
            </button>
          </div>

          {/* Live Camera Viewport */}
          <div
            style={{
              position: "relative",
              background: "#0F172A",
              borderRadius: 12,
              overflow: "hidden",
              aspectRatio: "4 / 3",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ width: "100%", height: "100%", objectFit: "cover", display: cameraError ? "none" : "block" }}
            />
            {cameraError && (
              <div style={{ padding: 20, textAlign: "center", color: "#E2E8F0", fontSize: 13 }}>
                <Camera size={32} style={{ margin: "0 auto 8px", opacity: 0.7 }} />
                <p style={{ margin: "0 0 12px" }}>{cameraError}</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    background: "#2563EB",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: 8,
                    padding: "9px 16px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Open Device Camera
                </button>
              </div>
            )}
          </div>

          {/* Hidden camera-only fallback (no gallery selection) */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={handleCameraInputFallback}
          />

          <p style={{ margin: "10px 0 14px", fontSize: 12, color: "#64748B", textAlign: "center" }}>
            Live camera capture only — gallery uploads are disabled for verification integrity.
          </p>

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <button
              type="button"
              onClick={startCamera}
              style={{
                padding: "9px 14px",
                borderRadius: 9,
                border: "1px solid #CBD5E1",
                background: "#F8FAFC",
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <RefreshCw size={14} /> Retry Camera
            </button>
            <button
              type="button"
              disabled={!cameraReady || !gps || capturing}
              onClick={handleLiveCapture}
              style={{
                flex: 1,
                padding: "10px 16px",
                borderRadius: 9,
                border: "none",
                background: !cameraReady || !gps || capturing ? "#94A3B8" : "#2563EB",
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: 13.5,
                cursor: !cameraReady || !gps || capturing ? "not-allowed" : "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
            >
              <Camera size={16} />
              {capturing ? "Saving GPS Photo..." : "Capture & Save GPS Photo"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
