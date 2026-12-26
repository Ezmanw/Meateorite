// Turns BOOKLET.md into a page you can print. Use: node booklet.js > booklet.html
const fs = require("node:fs"), path = require("node:path");
const safe = t => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const words = t => safe(t).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*\s][^*]*)\*/g, "<i>$1</i>");

// Just the words, for putting inside another page
function toBody(text) {
  const out = [];
  let first = true;
  for (const part of text.split(/\n---\n/)) {
    out.push(`<section${first ? ' class="cover"' : ""}>`);
    first = false;
    // Code blocks stay whole; everything else is split at empty lines.
    for (const block of part.match(/```[\s\S]*?```|(?:(?!```)[^\n]+\n?)+/g) ?? []) {
      const b = block.trim();
      if (!b) continue;
      if (b.startsWith("```")) out.push(`<pre>${safe(b.replace(/^```\w*\n|\n?```$/g, ""))}</pre>`);
      else if (/^#+ /.test(b)) { const level = b.match(/^#+/)[0].length; out.push(`<h${level}>${words(b.slice(level + 1))}</h${level}>`); }
      else if (b.startsWith("|")) {
        const [head, , ...rows] = b.split("\n").map(l => l.split("|").slice(1, -1).map(c => words(c.trim())));
        out.push(`<table>${head.some(Boolean) ? `<tr>${head.map(c => `<th>${c}</th>`).join("")}</tr>` : ""}${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`);
      } else if (/^(-|\d+\.) /.test(b)) {
        const tag = b.startsWith("-") ? "ul" : "ol";
        out.push(`<${tag}>${b.split("\n").map(l => `<li>${words(l.replace(/^(-|\d+\.) /, ""))}</li>`).join("")}</${tag}>`);
      } else out.push(`<p>${words(b)}</p>`);
    }
    out.push("</section>");
  }
  return out.join("\n");
}
const toHtml = text => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Meateorite booklet</title>
<style>
  :root { color-scheme: light; } * { box-sizing: border-box; }
  body { margin: 0 auto; padding: 20px; max-width: 720px; font: 16px/1.5 system-ui, sans-serif; background: #fff; color: #2a2522; }
  h1, h2, h3 { break-after: avoid; } h1 { font-size: 34px; line-height: 1.1; margin: 0 0 12px; color: #a63a24; } h2 { font-size: 24px; line-height: 1.2; margin: 20px 0 10px; } h3 { font-size: 18px; margin: 20px 0 6px; }
  p, ul, ol { margin: 0 0 10px; }
  pre { margin: 0 0 12px; padding: 10px 14px; background: #f6f3ee; border-radius: 6px; font: 14px/1.5 ui-monospace, monospace; white-space: pre-wrap; break-inside: avoid; }
  code { font: 0.92em ui-monospace, monospace; background: #f6f3ee; padding: 1px 4px; border-radius: 4px; }
  table { border-collapse: collapse; width: 100%; margin: 0 0 12px; } th, td { text-align: left; vertical-align: top; padding: 5px 8px 5px 0; border-bottom: 1px solid #e3dbcf; } tr { break-inside: avoid; }
  section { padding-bottom: 24px; }
  @page { size: A5; margin: 12mm 13mm; }
  @media print { body { padding: 0; font-size: 11px; line-height: 1.42; } pre { font-size: 9.5px; padding: 6px 10px; margin-bottom: 9px; } th, td { padding: 3.5px 8px 3.5px 0; } section { break-after: page; padding: 0; } section:last-child { break-after: auto; } h1 { font-size: 26px; } h2 { font-size: 18px; margin-top: 8px; } h3 { font-size: 14px; } }
</style></head><body>
${toBody(text)}
</body></html>
`;
module.exports = { toHtml, toBody };
if (require.main === module) process.stdout.write(toHtml(fs.readFileSync(path.join(__dirname, "BOOKLET.md"), "utf8")));
