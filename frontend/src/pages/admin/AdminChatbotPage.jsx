import { useRef, useState } from "react";

const MAX_SIZE = 20 * 1024 * 1024; // 20MB

// Sample data. Replace with data from your backend.
const INITIAL_DOCS = [
  { id: 1, name: "Maatram_Foundation_Overview.pdf", size: 1.24 * 1024 * 1024, uploaded: "2026-12-10T11:32:00", chunks: 132 },
  { id: 2, name: "Scholarship_Guidelines.pdf", size: 684.5 * 1024, uploaded: "2026-12-12T16:05:00", chunks: 74 },
  { id: 3, name: "Student_FAQ.pdf", size: 312.8 * 1024, uploaded: "2026-12-19T14:08:00", chunks: 42 },
];

const formatSize = (bytes) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
    : `${(bytes / 1024).toFixed(1)} KB`;

const formatDate = (value) => (value ? new Date(value).toLocaleString("en-US") : "Never");

export default function ChatbotManagement() {
  const [docs, setDocs] = useState(INITIAL_DOCS);
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [lastBuilt, setLastBuilt] = useState("2026-12-19T14:10:00");
  const inputRef = useRef(null);

  const totalChunks = docs.reduce((sum, d) => sum + d.chunks, 0);
  const isBuilt = totalChunks > 0;

  // Simulates a server delay. Replace with your fetch() calls.
  const wait = () => new Promise((resolve) => setTimeout(resolve, 900));

  const selectFile = (selected) => {
    if (!selected) return;
    setError("");
    setFile(null);
    if (!selected.name.toLowerCase().endsWith(".pdf")) return setError("Only PDF files are allowed.");
    if (selected.size > MAX_SIZE) return setError("File must be 20MB or smaller.");
    setFile(selected);
  };

  const upload = async () => {
    setBusy("upload");
    await wait();
    setDocs((prev) => [
      ...prev,
      {
        id: Date.now(),
        name: file.name,
        size: file.size,
        uploaded: new Date().toISOString(),
        chunks: Math.max(1, Math.round(file.size / 8000)), // demo estimate only
      },
    ]);
    setLastBuilt(new Date().toISOString());
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
    setBusy("");
  };

  const rebuild = async () => {
    setBusy("rebuild");
    await wait();
    setLastBuilt(new Date().toISOString());
    setBusy("");
  };

  const refresh = async () => {
    setBusy("refresh");
    await wait();
    setBusy("");
  };

  const remove = (doc) => {
    if (window.confirm(`Delete ${doc.name}?`)) {
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
    }
  };

  const statusRows = [
    ["Groq AI API (LLM)", <span className="cm-badge">✅ Configured (Active)</span>],
    ["Knowledge Index", <span className={`cm-badge ${isBuilt ? "" : "cm-badge-off"}`}>{isBuilt ? "✅ Built" : "Not built"}</span>],
    ["Vector Database", <b>Local Vector Store</b>],
    ["Embedding Model", <b className="cm-small">Xenova/all-MiniLM-L6-v2</b>],
    ["Total Chunks", <b>{totalChunks} chunks</b>],
    ["Documents Indexed", <b>{docs.length} PDFs</b>],
    ["Last Built", <b className="cm-small">{formatDate(lastBuilt)}</b>],
  ];

  return (
    <div className="cm-page">
      <style>{css}</style>
      <div className="cm-wrap">
        <header className="cm-header">
          <h1>🤖 AI Chatbot Management</h1>
          <div className="cm-stats">
            <div><strong>{docs.length}</strong><span>DOCUMENTS</span></div>
            <div><strong>{totalChunks}</strong><span>CHUNKS</span></div>
            <div><strong>{isBuilt ? "Live" : "Empty"}</strong><span>INDEX STATUS</span></div>
          </div>
        </header>

        <div className="cm-grid">
          <section className="cm-card">
            <h2 className="cm-dark">🟢 System Status</h2>
            <div className="cm-body">
              {statusRows.map(([label, value]) => (
                <div className="cm-row" key={label}>
                  <span>{label}</span>
                  {value}
                </div>
              ))}
            </div>
          </section>

          <section className="cm-card">
            <h2 className="cm-dark">📤 Upload Document</h2>
            <div className="cm-body">
              <button
                type="button"
                className="cm-drop"
                onClick={() => inputRef.current.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  selectFile(e.dataTransfer.files[0]);
                }}
              >
                <span className="cm-icon">📄</span>
                <span className="cm-drop-title">{file ? file.name : "Click to select a PDF file"}</span>
                <span className="cm-drop-hint">{file ? formatSize(file.size) : "Max 20MB · PDF only"}</span>
              </button>
              <input
                ref={inputRef}
                type="file"
                accept="application/pdf"
                hidden
                onChange={(e) => selectFile(e.target.files[0])}
              />
              {error && <p className="cm-error" role="alert">{error}</p>}
              <button className="cm-upload" disabled={!file || !!busy} onClick={upload}>
                {busy === "upload" ? "Indexing..." : "⬆️ Upload & Index"}
              </button>
            </div>
          </section>
        </div>

        <section className="cm-card cm-docs">
          <h3>📚 Knowledge Base Documents</h3>
          <div className="cm-actions">
            <button className="cm-rebuild" onClick={rebuild} disabled={!!busy}>
              {busy === "rebuild" ? "Rebuilding..." : "🔄 Rebuild AI Index"}
            </button>
            <button className="cm-refresh" onClick={refresh} disabled={!!busy}>
              {busy === "refresh" ? "Refreshing..." : "🔃 Refresh"}
            </button>
          </div>
          <div className="cm-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>DOCUMENT NAME</th>
                  <th>SIZE</th>
                  <th>UPLOADED</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {docs.length === 0 && (
                  <tr><td colSpan="5" className="cm-muted">No documents uploaded yet.</td></tr>
                )}
                {docs.map((doc, i) => (
                  <tr key={doc.id}>
                    <td className="cm-muted">{i + 1}</td>
                    <td className="cm-name">📄 {doc.name}</td>
                    <td>{formatSize(doc.size)}</td>
                    <td className="cm-muted cm-date">{formatDate(doc.uploaded)}</td>
                    <td>
                      <button className="cm-delete" onClick={() => remove(doc)} disabled={!!busy}>
                        🗑 Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="cm-help">
          <h3>💡 How to Configure the Chatbot</h3>
          <ol>
            <li>Powered by high-speed <b>Groq API (Llama / GPT-OSS)</b></li>
            <li>Your API key is configured in <code>backend/.env</code> (<code>GROQ_API_KEY</code>)</li>
            <li>Upload your Maatram Foundation PDF documents above</li>
            <li>Click <b>Rebuild AI Index</b> to process new documents</li>
            <li>Test the chatbot using the floating 🌱 button on any student page</li>
          </ol>
        </section>
      </div>
    </div>
  );
}

const css = `
.cm-page { background:#ffffff; width:100%; padding:0; font-family:"Inter","Plus Jakarta Sans",sans-serif; font-size:14px; color:#1e293b; }
.cm-page * { box-sizing:border-box; }
.cm-page button { font-family:inherit; cursor:pointer; }
.cm-page button:disabled { cursor:not-allowed; }
.cm-wrap { width:100%; max-width:none; margin:0; }

.cm-header { display:flex; flex-wrap:wrap; gap:20px; justify-content:space-between; align-items:center; padding:26px 32px; border-radius:22px; background:linear-gradient(120deg,#FDD835 0%,#FBC62D 55%,#F8B52A 100%); box-shadow:0 10px 26px rgba(248,181,42,.28); }
.cm-header h1 { margin:0; font-size:26px; font-weight:800; color:#1e293b; letter-spacing:-0.015em; }
.cm-stats { display:flex; padding:12px 0; border-radius:16px; background:rgba(255,255,255,.32); border:1px solid rgba(255,255,255,.55); }
.cm-stats div { display:flex; flex-direction:column; align-items:center; gap:3px; padding:0 24px; border-right:1px solid rgba(0,0,0,.12); }
.cm-stats div:last-child { border:0; }
.cm-stats strong { font-size:24px; font-weight:800; line-height:1.15; color:#0f172a; }
.cm-stats span { font-size:11px; font-weight:700; letter-spacing:.5px; color:#4a3b12; }

.cm-grid { display:grid; grid-template-columns:1fr 1fr; gap:20px; margin-top:22px; }
.cm-card { background:#fff; border-radius:18px; border:1.5px solid #e2e8f0; overflow:hidden; box-shadow:0 4px 16px rgba(15,23,42,.04); }
.cm-dark { margin:0; padding:14px 20px; font-size:15.5px; font-weight:700; color:#fff; background:linear-gradient(135deg,#0f172a,#1e293b); border-bottom:3px solid #facc15; }
.cm-body { padding:16px 20px 20px; }
.cm-row { display:flex; justify-content:space-between; align-items:center; gap:12px; min-height:44px; padding:8px 14px; border-radius:10px; font-size:13.5px; font-weight:500; color:#475569; }
.cm-row:nth-child(odd) { background:#fffbeb; }
.cm-row b { color:#0f172a; font-weight:700; }
.cm-row b.cm-small { font-size:12.5px; }
.cm-badge { padding:4px 12px; border-radius:999px; background:#16a34a; color:#fff; font-size:12px; font-weight:600; white-space:nowrap; }
.cm-badge-off { background:#94a3b8; }

.cm-drop { width:100%; min-height:190px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; border:2px dashed #60a5fa; border-radius:16px; background:linear-gradient(135deg,#eff6ff,#dbeafe); padding:18px; }
.cm-icon { width:58px; height:58px; display:grid; place-items:center; margin-bottom:6px; border-radius:50%; background:#2563eb; font-size:28px; box-shadow:0 8px 18px rgba(37,99,235,.28); }
.cm-drop-title { font-size:14.5px; font-weight:600; color:#1e3a8a; overflow-wrap:anywhere; padding:0 10px; }
.cm-drop-hint { font-size:12.5px; font-weight:600; color:#64748b; }
.cm-error { color:#dc2626; margin:10px 0 0; font-size:13px; font-weight:600; }
.cm-upload { width:100%; margin-top:14px; padding:12px 18px; border:0; border-radius:12px; background:#2563eb; color:#fff; font-size:14px; font-weight:700; }
.cm-upload:disabled { background:#e2e8f0; color:#94a3b8; }

.cm-docs { margin-top:22px; padding:20px 22px; border-color:#e2e8f0; }
.cm-docs h3, .cm-help h3 { margin:0 0 14px; font-size:16.5px; font-weight:800; color:#0f172a; }
.cm-actions { display:flex; flex-wrap:wrap; gap:10px; margin-bottom:16px; }
.cm-rebuild, .cm-refresh { padding:9px 18px; border-radius:10px; font-size:13px; font-weight:700; }
.cm-rebuild { border:1px solid #e6bb00; background:linear-gradient(135deg,#ffd629,#f8b52a); color:#0f172a; }
.cm-refresh { border:1px solid #e2e8f0; background:#f8fafc; color:#334155; }
.cm-table-wrap { overflow-x:auto; border:1px solid #e2e8f0; border-radius:14px; }
.cm-docs table { width:100%; min-width:640px; border-collapse:collapse; text-align:center; font-size:13.5px; }
.cm-docs th { padding:13px 14px; background:#0f172a; color:#fff; font-size:12px; font-weight:700; letter-spacing:.5px; border-bottom:3px solid #facc15; }
.cm-docs td { padding:12px 14px; border-bottom:1px solid #f1f5f9; color:#334155; }
.cm-docs tbody tr:nth-child(even) { background:#f8fafc; }
.cm-docs tbody tr:last-child td { border-bottom:0; }
.cm-name { font-weight:600; color:#0f172a; overflow-wrap:anywhere; }
.cm-muted { color:#64748b; }
.cm-date { font-size:12.5px; }
.cm-delete { padding:6px 14px; border-radius:8px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; font-size:12.5px; font-weight:700; }

.cm-help { margin-top:20px; padding:20px 24px; border-radius:18px; background:#fffbeb; border:1px solid #fde68a; }
.cm-help ol { margin:0; padding-left:20px; color:#475569; font-size:13.5px; line-height:1.75; }
.cm-help code { padding:2px 6px; border-radius:6px; background:#fef3c7; font-size:12.5px; }

@media (max-width:900px) {
  .cm-grid { grid-template-columns:1fr; }
  .cm-header { padding:20px 18px; border-radius:18px; }
  .cm-header h1 { font-size:21px; }
  .cm-stats { width:100%; }
  .cm-stats div { flex:1; padding:0 8px; }
  .cm-stats strong { font-size:20px; }
  .cm-stats span { font-size:10.5px; text-align:center; }
  .cm-row { font-size:13px; flex-wrap:wrap; }
  .cm-docs { padding:16px 14px; }
}
`;