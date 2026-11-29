const SLUG = /^[a-z][a-z0-9-]{0,63}$/u;
const headingPattern = /^(#{2,3}) +(.+?) +\{#([a-z][a-z0-9-]{0,63})\}$/u;
const figurePattern = /^!\[\]\(image:([a-z][a-z0-9-]{0,63})\)$/u;
const lineLimit = 1000;
const documentLimit = 24_000;
const maximumBlocks = 190;
const maximumFigures = 6;

export function guideSlug(value) {
  return typeof value === "string" && SLUG.test(value);
}

function inline(line) {
  const tokens = [];
  let offset = 0;
  for (const match of line.matchAll(/\[([^\]\n]{1,160})\]\(([^)\n]{1,220})\)|`([^`\n]{1,120})`/gu)) {
    if (match.index > offset) tokens.push({ kind: "text", text: line.slice(offset, match.index) });
    if (match[3]) {
      tokens.push({ kind: "key", text: match[3] });
    } else {
      const reference = /^(article|lesson):([a-z][a-z0-9-]{0,63})(?:#([a-z][a-z0-9-]{0,63}))?$/u.exec(match[2]);
      if (reference && (reference[1] === "article" || !reference[3])) {
        tokens.push({ kind: reference[1], id: reference[2], anchor: reference[3] ?? null, text: match[1] });
      } else {
        tokens.push({ kind: "text", text: match[1] });
      }
    }
    offset = match.index + match[0].length;
  }
  if (offset < line.length) tokens.push({ kind: "text", text: line.slice(offset) });
  return tokens;
}

function tableCells(line) {
  if (!line.startsWith("|") || !line.endsWith("|")) return null;
  const cells = line.slice(1, -1).split("|").map(cell => cell.trim());
  return cells.length <= 6 ? cells : null;
}

/**
 * The guide supports text, fixed heading anchors, lists, comparison tables
 * and registered links and figures. All returned text is rendered with DOM
 * text nodes. The markup can be used by the manual without embedding URLs.
 */
export function parseGuideMarkup(source, allowedAnchors) {
  if (typeof source !== "string" || source.length > documentLimit) return null;
  const lines = source.trim().split(/\r?\n/u).map(line => line.trim());
  if (!lines[0] || lines.some(line => line.length > lineLimit)) return null;
  const blocks = [];
  const anchors = new Set();
  const declared = new Set(allowedAnchors);
  let figures = 0;
  for (let index = 0; index < lines.length; index++) {
    if (blocks.length >= maximumBlocks) return null;
    const line = lines[index];
    if (!line) continue;
    const heading = headingPattern.exec(line);
    const figure = figurePattern.exec(line);
    if (heading) {
      const [, marks, text, anchor] = heading;
      if (!declared.has(anchor) || anchors.has(anchor)) return null;
      anchors.add(anchor);
      blocks.push({ kind: "heading", level: marks.length, anchor, text });
    } else if (figure) {
      if (++figures > maximumFigures) return null;
      blocks.push({ kind: "figure", id: figure[1] });
    } else if (line.startsWith("- ")) {
      const items = [inline(line.slice(2))];
      while (lines[index + 1]?.startsWith("- ")) items.push(inline(lines[++index].slice(2)));
      blocks.push({ kind: "list", items });
    } else {
      const header = tableCells(line);
      const rule = lines[index + 1] && tableCells(lines[index + 1]);
      if (header && rule?.length === header.length && rule.every(cell => /^-{3,}$/u.test(cell))) {
        index++;
        const rows = [];
        for (let row = lines[index + 1] && tableCells(lines[index + 1]); row?.length === header.length;
          row = lines[index + 1] && tableCells(lines[index + 1])) {
          if (rows.length >= 24) return null;
          rows.push(row.map(inline));
          index++;
        }
        blocks.push({ kind: "table", header, rows });
      } else {
        blocks.push({ kind: "paragraph", text: inline(line) });
      }
    }
  }
  return anchors.size === declared.size ? blocks : null;
}
