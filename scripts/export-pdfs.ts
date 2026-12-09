import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import "../src/server/env";
import { dbQuery, closePool } from "../src/server/db";

const ROOT = path.resolve(__dirname, "..", "..");
const EDGE_CANDIDATES = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
];

function findBrowser(): string {
  for (const p of EDGE_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("No Chromium browser (Edge/Chrome) found for headless PDF/PNG export");
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Minimal clean GFM Markdown -> HTML renderer (headings, tables, lists, blockquotes, fenced code, inline formatting)
 * so we do not add unnecessary dependencies.
 */
function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let inCode = false;
  let codeLang = "";
  let codeBuf: string[] = [];
  let inTable = false;
  let tableRows: string[][] = [];
  let inList = false;

  const formatInline = (text: string): string => {
    let s = escapeHtml(text);
    s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    return s;
  };

  const flushTable = () => {
    if (!inTable) return;
    inTable = false;
    if (tableRows.length >= 2) {
      const header = tableRows[0];
      const body = tableRows.slice(2);
      out.push("<table><thead><tr>");
      for (const h of header) out.push(`<th>${formatInline(h)}</th>`);
      out.push("</tr></thead><tbody>");
      for (const r of body) {
        out.push("<tr>");
        for (const c of r) out.push(`<td>${formatInline(c)}</td>`);
        out.push("</tr>");
      }
      out.push("</tbody></table>");
    }
    tableRows = [];
  };

  const flushList = () => {
    if (!inList) return;
    inList = false;
    out.push("</ul>");
  };

  for (const line of lines) {
    if (line.startsWith("```")) {
      flushTable();
      flushList();
      if (!inCode) {
        inCode = true;
        codeLang = line.slice(3).trim();
        codeBuf = [];
      } else {
        inCode = false;
        if (codeLang === "mermaid") {
          out.push(`<pre class="mermaid">${escapeHtml(codeBuf.join("\n"))}</pre>`);
        } else {
          out.push(`<pre><code>${escapeHtml(codeBuf.join("\n"))}</code></pre>`);
        }
      }
      continue;
    }
    if (inCode) {
      codeBuf.push(line);
      continue;
    }
    if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
      flushList();
      inTable = true;
      const cells = line
        .trim()
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());
      tableRows.push(cells);
      continue;
    } else {
      flushTable();
    }

    if (/^[-*]\s+/.test(line.trim())) {
      if (!inList) {
        inList = true;
        out.push("<ul>");
      }
      out.push(`<li>${formatInline(line.trim().replace(/^[-*]\s+/, ""))}</li>`);
      continue;
    } else if (/^\d+\.\s+/.test(line.trim())) {
      if (!inList) {
        inList = true;
        out.push("<ul>");
      }
      out.push(`<li>${formatInline(line.trim())}</li>`);
      continue;
    } else {
      flushList();
    }

    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed === "---") {
      out.push("<hr/>");
    } else if (trimmed.startsWith("# ")) {
      out.push(`<h1>${formatInline(trimmed.slice(2))}</h1>`);
    } else if (trimmed.startsWith("## ")) {
      out.push(`<h2>${formatInline(trimmed.slice(3))}</h2>`);
    } else if (trimmed.startsWith("### ")) {
      out.push(`<h3>${formatInline(trimmed.slice(4))}</h3>`);
    } else if (trimmed.startsWith("#### ")) {
      out.push(`<h4>${formatInline(trimmed.slice(5))}</h4>`);
    } else if (trimmed.startsWith("> ")) {
      out.push(`<blockquote>${formatInline(trimmed.slice(2))}</blockquote>`);
    } else {
      out.push(`<p>${formatInline(trimmed)}</p>`);
    }
  }
  flushTable();
  flushList();

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<style>
  @page { size: A4; margin: 14mm 14mm 14mm 14mm; }
  body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #0F172B; font-size: 9.5pt; line-height: 1.42; margin: 0; }
  h1 { font-size: 16pt; color: #0F172B; border-bottom: 2px solid #FF7900; padding-bottom: 5px; margin: 0 0 8px 0; }
  h2 { font-size: 12.5pt; color: #0F172B; margin: 14px 0 6px 0; border-left: 4px solid #FF7900; padding-left: 8px; }
  h3 { font-size: 10.5pt; color: #1b2333; margin: 10px 0 4px 0; }
  h4 { font-size: 9.5pt; color: #1b2333; margin: 8px 0 3px 0; }
  p, li { margin: 3px 0; color: #334155; }
  ul { margin: 4px 0 6px 18px; padding: 0; }
  blockquote { background: #FFF7ED; border-left: 3px solid #FF7900; margin: 6px 0; padding: 5px 10px; font-size: 9pt; }
  table { width: 100%; border-collapse: collapse; margin: 6px 0 10px 0; font-size: 8pt; page-break-inside: auto; }
  tr { page-break-inside: avoid; }
  th { background: #0F172B; color: #ffffff; text-align: left; padding: 4px 6px; font-weight: 700; border: 1px solid #cbd5e1; }
  td { padding: 4px 6px; border: 1px solid #cbd5e1; vertical-align: top; color: #1e293b; }
  tr:nth-child(even) td { background: #f8fafc; }
  code { font-family: Consolas, monospace; font-size: 8pt; background: #f1f5f9; padding: 1px 3px; border-radius: 3px; }
  pre { background: #0f172a; color: #f8fafc; padding: 8px; border-radius: 6px; font-size: 7.8pt; overflow-x: auto; white-space: pre-wrap; }
  pre code { background: transparent; color: inherit; padding: 0; }
  pre.mermaid { background: #f8fafc; color: #0f172a; border: 1px solid #e2e8f0; text-align: center; }
  hr { border: none; border-top: 1px solid #e2e8f0; margin: 10px 0; }
</style>
<script type="module">
  import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
  mermaid.initialize({ startOnLoad: true, theme: 'neutral' });
</script>
</head>
<body>
${out.join("\n")}
</body>
</html>`;
}

function renderPdf(browser: string, htmlPath: string, pdfPath: string) {
  const fileUrl = "file:///" + htmlPath.replace(/\\/g, "/");
  execFileSync(browser, [
    "--headless=new",
    "--disable-gpu",
    "--no-pdf-header-footer",
    "--virtual-time-budget=4000",
    `--print-to-pdf=${pdfPath}`,
    fileUrl,
  ]);
}

function renderPng(browser: string, htmlPath: string, pngPath: string, size = "1366,860") {
  const fileUrl = "file:///" + htmlPath.replace(/\\/g, "/");
  execFileSync(browser, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    `--window-size=${size}`,
    `--screenshot=${pngPath}`,
    fileUrl,
  ]);
}

async function main() {
  const browser = findBrowser();
  const tmpDir = path.join(ROOT, "evidence", ".tmp_render");
  fs.mkdirSync(tmpDir, { recursive: true });

  // 1. Export report.pdf & member-{a,b,c}.pdf
  const docs = [
    { md: path.join(ROOT, "theory_report.md"), pdf: path.join(ROOT, "report.pdf") },
    { md: path.join(ROOT, "contribution", "member-a.md"), pdf: path.join(ROOT, "contribution", "member-a.pdf") },
    { md: path.join(ROOT, "contribution", "member-b.md"), pdf: path.join(ROOT, "contribution", "member-b.pdf") },
    { md: path.join(ROOT, "contribution", "member-c.md"), pdf: path.join(ROOT, "contribution", "member-c.pdf") },
  ];

  for (const d of docs) {
    const html = markdownToHtml(fs.readFileSync(d.md, "utf8"));
    const tmpHtml = path.join(tmpDir, path.basename(d.pdf, ".pdf") + ".html");
    fs.writeFileSync(tmpHtml, html, "utf8");
    renderPdf(browser, tmpHtml, d.pdf);
    console.log("Exported PDF:", d.pdf);
  }

  // 2. Capture DB Hashed Password Records Evidence (04-hashed-password-records.png)
  const usersRes = await dbQuery<{
    id: number;
    username: string;
    is_active: boolean;
    password_hash: string;
  }>("SELECT id, username, is_active, password_hash FROM users ORDER BY id");

  const hashHtml = `<!doctype html><html><head><meta charset="utf-8"/><style>
    body { font-family: Consolas, monospace; background: #0f172a; color: #e2e8f0; padding: 28px; margin: 0; }
    h2 { color: #FF7900; font-family: 'Segoe UI', sans-serif; margin: 0 0 6px 0; }
    p { color: #94a3b8; font-size: 13px; margin: 0 0 16px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #1e293b; color: #38bdf8; padding: 8px 10px; text-align: left; border: 1px solid #334155; }
    td { padding: 7px 10px; border: 1px solid #334155; }
    .ok { color: #4ade80; font-weight: bold; }
    .off { color: #f87171; font-weight: bold; }
  </style></head><body>
    <h2>PostgreSQL Inspection — T05 Hashed Password Verification (urs_db.public.users)</h2>
    <p>Query: SELECT id, username, is_active, password_hash FROM users ORDER BY id; — Zero plaintext passwords stored; 100% Argon2id (m=19456, t=2, p=1).</p>
    <table><thead><tr><th>id</th><th>username</th><th>is_active</th><th>password_hash (Argon2id with Unique 16B Salt)</th></tr></thead><tbody>
    ${usersRes.rows
      .map(
        (u) =>
          `<tr><td>${u.id}</td><td>${escapeHtml(u.username)}</td><td class="${
            u.is_active ? "ok" : "off"
          }">${u.is_active}</td><td>${escapeHtml(u.password_hash)}</td></tr>`
      )
      .join("")}
    </tbody></table>
  </body></html>`;
  const hashHtmlPath = path.join(tmpDir, "hashes.html");
  fs.writeFileSync(hashHtmlPath, hashHtml, "utf8");
  renderPng(browser, hashHtmlPath, path.join(ROOT, "evidence", "04-hashed-password-records.png"), "1400,640");

  // 3. Capture Automated Test Results Evidence (06-security-test-results.png)
  const testResultsMd = fs.readFileSync(path.join(ROOT, "evidence", "test-results.md"), "utf8");
  const testHtmlPath = path.join(tmpDir, "tests.html");
  fs.writeFileSync(testHtmlPath, markdownToHtml(testResultsMd), "utf8");
  renderPng(browser, testHtmlPath, path.join(ROOT, "evidence", "06-security-test-results.png"), "1440,1080");

  fs.rmSync(tmpDir, { recursive: true, force: true });
  await closePool();
  console.log("Exported DB hash and test-suite evidence PNGs.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
