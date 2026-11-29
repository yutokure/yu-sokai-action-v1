import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { posix } from "node:path";
import { html, articlePath } from "./html.mjs";
import { SOURCE_LOCALE } from "../../src/localization/index.js";

const headingPattern = /^(#{1,6}) +(.+?) *#*$/u;
const tableRule = /^\|(?:\s*:?-{3,}:?\s*\|)+$/u;
const listPattern = /^(?:([-*])|(\d+)\.) +(.*)$/u;
const slug = text => text.toLowerCase().replace(/<[^>]*>/gu, "").replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s+/gu, "-");
const canonicalPath = path => /^[\p{L}\p{N}_. /-]+\.md$/u.test(path) && posix.normalize(path) === path && !path.startsWith("/") && !path.startsWith("../");

function markdownSections(source) {
  const used = new Set();
  let fenced = false;
  const entries = source.replace(/^\uFEFF/u, "").split(/\r?\n/u).flatMap(line => {
    if (/^\s*\x60{3}[a-z0-9-]*\s*$/iu.test(line)) {
      fenced = !fenced;
      return [{ line }];
    }
    if (fenced) return [{ line }];
    const match = headingPattern.exec(line);
    if (!match) return [{ line }];
    const [, marks, title] = match;
    const key = slug(title);
    let id = key;
    for (let index = 1; used.has(id); index++) id = key + "-" + index;
    used.add(id);
    return [{ line, heading: { level: marks.length, title, id } }];
  });
  if (fenced) throw new Error("Unclosed Markdown code fence");
  return entries;
}

export async function readSupportSources(inputs, root, { edition }) {
  return Promise.all(inputs.map(async ([id, spec, { omitPreamble = false } = {}]) => {
    const [path, selected, extra] = spec.split("#");
    if (!canonicalPath(path) || extra !== undefined) throw new Error("Invalid FRP-01 Markdown source " + spec);
    const data = await readFile(new URL(path, root));
    const lines = markdownSections(data.toString("utf8"));
    const first = lines.findIndex(({ heading }) => heading && (selected === undefined ? heading.level === 1 :
      heading.id === selected || heading.title === selected));
    if (first < 0) throw new Error("Manual heading not found in " + spec);
    const heading = lines[first].heading;
    const next = lines.findIndex((entry, index) => index > first && entry.heading?.level <= heading.level);
    const selectedLines = lines.slice(first + 1, next === -1 ? lines.length : next);
    const firstSection = edition === "preview" && omitPreamble ? selectedLines.findIndex(entry => entry.heading) : 0;
    if (firstSection < 0) throw new Error("Manual sections not found in " + spec);
    const content = selectedLines.slice(firstSection);
    if (edition === "preview" && content.some(({ line }) => /github\.com\/[^/]+\/[^/]+\/releases\b/iu.test(line))) {
      throw new Error("Publication URL in preview material from " + spec);
    }
    return {
      id, title: heading.title, locale: SOURCE_LOCALE, chapter: "support", path, heading,
      lines: content,
      sha256: createHash("sha256").update(data).digest("hex")
    };
  }));
}

export const officialRepository = "https://github.com/yutokure/yu-sokai-action-v1";
export const officialRelease = version => officialRepository + "/releases/tag/v" + version;

export function isOfficialManualLink(url, version) {
  const issues = officialRepository + "/issues";
  return url === officialRelease(version) || url === issues ||
    url.startsWith(issues + "/") && /^[1-9][0-9]*$/u.test(url.slice(issues.length + 1));
}

export function renderSupport(source, sources, guideSections, { edition = "preview", version, leadFigure } = {}) {
  const inPage = heading => matchSection(source.id, heading.id);
  const text = [];
  const related = new Set();
  const externalLinks = new Set();
  const inlinePattern = /\\([\\[\]*_])|`([^`\n]+)`|\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\(([^)\n]+)\)/gu;

  function target(url) {
    if (/^https:\/\/[^\s<>]+$/u.test(url)) {
      if (edition === "preview") return null;
      if (!isOfficialManualLink(url, version)) throw new Error("Unapproved external manual link in " + source.path + ": " + url);
      externalLinks.add(url);
      return url;
    }
    if (url.includes(":") || url.startsWith("/") || url.startsWith("\\") || url.includes("?")) {
      throw new Error("Unsupported Markdown link in " + source.path + ": " + url);
    }
    const [path, fragment, extra] = url.split("#");
    if (extra !== undefined) throw new Error("Invalid Markdown fragment in " + source.path + ": " + url);
    const file = path ? posix.normalize(posix.join(posix.dirname(source.path), decodeURIComponent(path))) : source.path;
    if (!canonicalPath(file)) throw new Error("Invalid Markdown link in " + source.path + ": " + url);
    const id = fragment ? decodeURIComponent(fragment) : "";
    if (file === "docs/PLAYER_MANUAL.md" && guideSections.has(id)) {
      const { article, section } = guideSections.get(id);
      related.add(article);
      return articlePath(article, section);
    }
    const candidate = sources.find(item => item.path === file && item.heading.id === id)
      ?? sources.find(item => item.path === file && id && item.lines.some(({ heading }) => heading?.id === id))
      ?? sources.find(item => item.path === file && !id);
    if (candidate) {
      related.add(candidate.id);
      const heading = id && id !== candidate.heading.id ? "#" + matchSection(candidate.id, id) : "";
      return articlePath(candidate.id) + heading;
    }
    throw new Error("Unbundled Markdown link in " + source.path + ": " + url);
  }

  function inline(value) {
    let offset = 0;
    let output = "";
    const plain = content => { text.push(content); return html(content); };
    for (const match of value.matchAll(inlinePattern)) {
      output += plain(value.slice(offset, match.index));
      const [, escaped, code, strong, label, url] = match;
      if (escaped) output += plain(escaped);
      else if (code) output += "<code>" + plain(code) + "</code>";
      else if (strong) output += "<strong>" + inline(strong) + "</strong>";
      else {
        const href = target(url);
        const rel = href?.startsWith("https:") ? ' rel="noreferrer"' : "";
        output += href ? '<a href="' + html(href) + '"' + rel + '>' + inline(label) + "</a>" : inline(label);
      }
      offset = match.index + match[0].length;
    }
    return output + plain(value.slice(offset));
  }

  const entries = source.lines;
  const chunks = [];
  const cells = line => line.trim().slice(1, -1).split("|").map(value => value.trim());
  for (let position = 0; position < entries.length;) {
    const entry = entries[position++];
    const line = entry.line.trim();
    if (!line) continue;
    if (entry.heading) {
      if (leadFigure) {
        chunks.push(leadFigure.body);
        text.push(leadFigure.text);
        leadFigure = null;
      }
      const level = Math.min(6, entry.heading.level - source.heading.level + 1);
      chunks.push("<h" + level + ' id="' + html(inPage(entry.heading)) + '" tabindex="-1">' +
        inline(entry.heading.title) + "</h" + level + ">");
    } else if (/^\x60{3}[a-z0-9-]*$/iu.test(line)) {
      const code = [];
      while (position < entries.length && entries[position].line.trim() !== "\x60\x60\x60") code.push(entries[position++].line);
      if (position === entries.length) throw new Error("Unclosed code fence in " + source.path);
      position++;
      text.push(code.join("\n"));
      chunks.push("<pre><code>" + html(code.join("\n")) + "</code></pre>");
    } else if (/^<!--.*-->$/u.test(line) || /^[-*_]{3,}$/u.test(line)) {
      continue;
    } else if (line.startsWith("|") && line.endsWith("|") && tableRule.test(entries[position]?.line.trim() ?? "")) {
      const column = cells(line);
      const header = column.map(cell => '<th scope="col">' + inline(cell) + "</th>").join("");
      const rows = [];
      position++;
      while (/^\|.*\|$/u.test(entries[position]?.line.trim() ?? "")) {
        const row = cells(entries[position++].line);
        if (row.length !== column.length) throw new Error("Inconsistent table in " + source.path);
        rows.push("<tr>" + row.map(cell => "<td>" + inline(cell) + "</td>").join("") + "</tr>");
      }
      chunks.push('<div class="table-scroll" role="region" aria-label="' + html(source.title) + '" tabindex="0"><table>' +
        "<thead><tr>" + header + "</tr></thead><tbody>" + rows.join("") + "</tbody></table></div>");
    } else if (listPattern.test(line)) {
      const first = listPattern.exec(line);
      const ordered = first[2] !== undefined;
      const tag = ordered ? "ol" : "ul";
      const items = ["<li>" + inline(first[3]) + "</li>"];
      for (let item; (item = listPattern.exec(entries[position]?.line ?? "")) && (item[2] !== undefined) === ordered; position++) {
        items.push("<li>" + inline(item[3]) + "</li>");
      }
      chunks.push("<" + tag + (ordered && first[2] !== "1" ? ' start="' + first[2] + '"' : "") + ">" + items.join("") + "</" + tag + ">");
    } else {
      if (/^(?:~~~|\x60{3}|>|\s{2,}[-*] )/u.test(entry.line)) throw new Error("Unsupported manual Markdown in " + source.path + ": " + line);
      const paragraph = [line];
      while (entries[position]?.line.trim() && !entries[position].heading && !listPattern.test(entries[position].line)
        && !/^(?:\||<!--|[-*_]{3,}$)/u.test(entries[position].line)) paragraph.push(entries[position++].line.trim());
      chunks.push("<p>" + inline(paragraph.join(" ")) + "</p>");
    }
  }
  if (leadFigure) throw new Error("Missing section for intro figure in " + source.path);
  return { body: chunks.join("\n"), text: text.join(" "), related: [...related], externalLinks };
}

function matchSection(id, slug) {
  // Retain GitHub-visible heading slugs from the canonical Markdown.
  return "guide-" + id + "-" + slug;
}
