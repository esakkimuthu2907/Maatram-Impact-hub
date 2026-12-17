// backend/services/rag/pdfProcessor.js
// Page-aware PDF extraction and LangChain RecursiveCharacterTextSplitter chunking

const fs = require("fs");
const path = require("path");
const { Document } = require("@langchain/core/documents");
const { RecursiveCharacterTextSplitter } = require("@langchain/textsplitters");

const KNOWN_LABELS = {
  "media_1795179874060_e6d450cc.pdf": "School Visit Volunteering Guide",
  "media_1795179902075_485c8e43.pdf": "Offline Panel Interview Guidelines",
  "media_1795179915122_8bf4421b.pdf": "Transport & Food Volunteer Guidelines",
};

function resolveSourceLabel(filename) {
  if (KNOWN_LABELS[filename]) return KNOWN_LABELS[filename];
  return (
    filename
      .replace(/^\d+_/, "")
      .replace(/media_\d+_[a-f0-9]+\.pdf$/i, "")
      .replace(/\.pdf$/i, "")
      .replace(/[_-]+/g, " ")
      .trim() || filename
  );
}

function cleanPageText(text) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function extractPdfPages(filePath) {
  try {
    const { PDFParse } = require("pdf-parse");
    const absPath = path.resolve(filePath);
    const parser = new PDFParse({ url: absPath, verbosity: 0 });
    await parser.load();
    const result = await parser.getText();
    if (result && Array.isArray(result.pages) && result.pages.length > 0) {
      return result.pages
        .map((p, idx) => ({
          page: p.pageNumber || idx + 1,
          text: cleanPageText(p.text || ""),
        }))
        .filter(p => p.text.length > 20);
    }
    if (typeof result === "string" && result.trim()) {
      return [{ page: 1, text: cleanPageText(result) }];
    }
    return [];
  } catch (err) {
    console.error(`[RAG:PDF] Error extracting ${filePath}:`, err.message);
    return [];
  }
}

async function loadAndSplitPdf(filePath, options = {}) {
  const chunkSize = options.chunkSize || 800;
  const chunkOverlap = options.chunkOverlap || 150;
  const filename = path.basename(filePath);
  const sourceLabel = resolveSourceLabel(filename);

  const pages = await extractPdfPages(filePath);
  if (pages.length === 0) return [];

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize,
    chunkOverlap,
    separators: ["\n\n", "\n", ". ", "? ", "! ", " ", ""],
  });

  const pageDocs = pages.map(
    p =>
      new Document({
        pageContent: p.text,
        metadata: {
          source: filename,
          sourceLabel,
          page: p.page,
          docType: "pdf",
        },
      })
  );

  const splitDocs = await splitter.splitDocuments(pageDocs);
  return splitDocs.map((doc, idx) => {
    doc.metadata = {
      ...doc.metadata,
      chunkIndex: idx,
      chunkId: `${filename}_p${doc.metadata.page}_c${idx}`,
    };
    return doc;
  });
}

async function loadAllKnowledgeBasePdfs(kbDir, options = {}) {
  if (!fs.existsSync(kbDir)) return { documents: [], fileCount: 0 };
  const pdfFiles = fs.readdirSync(kbDir).filter(f => f.toLowerCase().endsWith(".pdf"));
  const allDocs = [];
  for (const file of pdfFiles) {
    const docs = await loadAndSplitPdf(path.join(kbDir, file), options);
    allDocs.push(...docs);
  }

  // Include official Maatram Impact Hub platform FAQs as vector documents
  const platformGuides = [
    "Maatram Foundation is a non-profit social initiative that empowers youth and communities through education, awareness, and social impact programs. Maatram Impact Hub is the official volunteer portal where students and alumni register, apply for drives, track volunteer hours, earn points, and download certificates.",
    "To register and get involved at Maatram Foundation: Sign up on Maatram Impact Hub with your full name, email, phone number, college, and role (Student or Alumni). New accounts require admin approval. Once approved, browse Opportunities, open an event, and click Register/Apply.",
    "Maatram ID (Application ID / MAA ID, e.g. MAA001) is your unique volunteer identifier on Maatram Impact Hub. It tracks your volunteer hours, points, event attendance, and certificates.",
    "Points, Leaderboard, Badges & Certificates: Volunteers earn 10 points per volunteer hour on Maatram Impact Hub. Points determine your rank on the Leaderboard and unlock achievement badges and downloadable certificates in the Contributions section.",
  ];
  platformGuides.forEach((text, i) => {
    allDocs.push(
      new Document({
        pageContent: text,
        metadata: {
          source: "Maatram Platform Guide",
          sourceLabel: "Maatram Impact Hub Guide",
          page: 1,
          docType: "guide",
          chunkIndex: i,
          chunkId: `platform_guide_${i}`,
        },
      })
    );
  });

  return { documents: allDocs, fileCount: pdfFiles.length };
}

module.exports = {
  extractPdfPages,
  loadAndSplitPdf,
  loadAllKnowledgeBasePdfs,
  resolveSourceLabel,
};
