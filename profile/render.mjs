// Vẽ các thẻ SVG (sáng + tối) vào profile/cards/ và ghi README.md ở thư mục gốc.
import sharp from "sharp";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const cfg = JSON.parse(await fs.readFile(path.join(here, "config.json"), "utf8"));

let gh = null;
try {
  gh = JSON.parse(await fs.readFile(path.join(here, "data", "github.json"), "utf8"));
} catch {}
const SAMPLE = !gh;

// Dữ liệu mẫu khi chưa có số liệu thật (thẻ sẽ ghi nhãn "Sample data")
const S = gh ?? {
  commits: 120, prs: 4, issues: 2, stars: 3, repos: 17, total: 59,
  languages: { Python: 850, Lua: 150 },
  weeks: Array.from({ length: 53 }, (_, w) => Array.from({ length: 7 }, (_, d) => ((w * 7 + d) * 37) % 5 === 0 ? 0 : ((w * 7 + d) * 13) % 5)),
  longest: 5, current: 2,
};

const THEMES = {
  dark: {
    bg: "#0A0A0A", border: "#2A2A2A", text: "#F5F5F5", muted: "#8A8A8A",
    shades: ["#161616", "#2E2E2E", "#5C5C5C", "#A8A8A8", "#FFFFFF"],
  },
  light: {
    bg: "#F4F4F4", border: "#CFCFCF", text: "#0A0A0A", muted: "#5E5E5E",
    shades: ["#E2E2E2", "#BDBDBD", "#7C7C7C", "#363636", "#000000"],
  },
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Hoạt ảnh: mỗi thẻ lặp lại sau 12 giây; trạng thái cuối luôn là thẻ hoàn chỉnh
const CSS = `
.f{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.s{animation:pop 12s infinite}
.g{filter:url(#glow)}
@keyframes pop{0%{opacity:0}6%,88%{opacity:1}96%,100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.s{animation:none;opacity:1}}`;

function wrap(w, h, t, inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<style>${CSS}</style>
<defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<rect width="${w}" height="${h}" rx="12" fill="${t.bg}" stroke="${t.border}"/>
${inner}
</svg>`;
}

const cell = (x, y, s, fill, delay, glow = false) =>
  `<rect class="s${glow ? " g" : ""}" x="${x}" y="${y}" width="${s - 1}" height="${s - 1}" rx="1" fill="${fill}" style="animation-delay:${delay.toFixed(2)}s"/>`;

const text = (x, y, str, size, fill, delay = 0, extra = "") =>
  `<text class="f s" x="${x}" y="${y}" font-size="${size}" fill="${fill}" style="animation-delay:${delay.toFixed(2)}s" ${extra}>${esc(str)}</text>`;

const label = (t, x, y) => (SAMPLE ? text(x, y, "Sample data", 11, t.muted) : "");

const hash = (s) => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h.toString(16).slice(0, 7);
};

// ---------- 1. Header: ảnh lưới + tên bằng pixel font ----------
const GLYPH = {
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

async function header(t) {
  const N = 40, CELL = 6;
  const img = await sharp(path.join(here, "avatar.jpg")).resize(N, N, { fit: "cover" }).grayscale().raw().toBuffer();
  const shade = (lum) => (lum < 40 ? 0 : lum < 90 ? 1 : lum < 150 ? 2 : lum < 210 ? 3 : 4);
  let face = "";
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const idx = shade(img[y * N + x]);
      const col = t === THEMES.light ? 4 - idx : idx;
      const delay = (x + y) * 0.01;
      face += cell(60 + x * CELL, 60 + y * CELL, CELL, t.shades[col], delay);
    }
  }
  const CW = 9;
  let name = "";
  let cx = 520;
  let i = 0;
  for (const ch of cfg.headerName) {
    const rows = GLYPH[ch] ?? GLYPH[" "];
    if (ch === " ") { cx += CW * 4; continue; }
    rows.forEach((row, ry) => {
      [...row].forEach((bit, rx) => {
        if (bit === "1") {
          name += cell(cx + rx * CW, 110 + ry * CW, CW, t.shades[4], 0.6 + i * 0.12 + ry * 0.02, true);
        }
      });
    });
    cx += CW * 6;
    i++;
  }
  const inner = face + name +
    text(520, 280, cfg.role, 20, t.text, 1.2) +
    text(520, 310, cfg.location, 16, t.muted, 1.4) +
    label(t, 1200, 340);
  return wrap(1280, 360, t, inner);
}

// ---------- 2. About: git log ----------
function about(t) {
  let inner = "";
  cfg.about.forEach((line, i) => {
    const y = 60 + i * 36;
    const d = i * 0.5;
    const head = i === 0 ? " (HEAD -> main)" : "";
    inner += text(40, y, hash(line), 15, t.muted, d);
    inner += text(120, y, `${head} ${line}`, 16, t.text, d + 0.2);
  });
  inner += `<line class="s" x1="24" y1="50" x2="24" y2="${60 + (cfg.about.length - 1) * 36}" stroke="${t.muted}" stroke-width="2" style="animation-delay:0.2s"/>`;
  inner += label(t, 1180, 30);
  return wrap(1280, 60 + cfg.about.length * 36 + 20, t, inner);
}

// ---------- 3. Stack: ô công nghệ lật dần ----------
function stack(t) {
  let inner = "";
  cfg.stack.forEach((name, i) => {
    const col = i % 8, row = Math.floor(i / 8);
    const x = 30 + col * 150, y = 30 + row * 80;
    inner += `<rect class="s" x="${x}" y="${y}" width="138" height="56" rx="6" fill="none" stroke="${t.border}" style="animation-delay:${i * 0.15}s"/>`;
    inner += cell(x + 14, y + 20, 16, t.shades[4], i * 0.15 + 0.2, true);
    inner += text(x + 40, y + 34, name, 15, t.text, i * 0.15 + 0.3);
  });
  const rows = Math.ceil(cfg.stack.length / 8);
  return wrap(1280, 60 + rows * 80, t, inner);
}

// ---------- 4. Stats: tháp khối (log) ----------
function stats(t) {
  const items = [["commits", S.commits], ["PRs", S.prs], ["issues", S.issues], ["stars", S.stars], ["repos", S.repos]];
  let inner = "";
  items.forEach(([k, v], i) => {
    const x = 50 + i * 115;
    const h = Math.min(180, 20 + Math.log10(v + 1) * 60);
    const base = 240;
    for (let r = 0; r < Math.ceil(h / 16); r++) {
      inner += cell(x, base - (r + 1) * 16, 16, t.shades[Math.min(4, r % 5)], i * 0.2 + r * 0.05);
    }
    inner += text(x, base - h - 12, String(v), 18, t.text, i * 0.2 + 0.4);
    inner += text(x, base + 24, k, 13, t.muted, i * 0.2 + 0.5);
  });
  inner += label(t, 460, 40);
  return wrap(630, 300, t, inner);
}

// ---------- 5. Languages: 100 ô = 100% ----------
function languages(t) {
  const total = Object.values(S.languages).reduce((a, b) => a + b, 0) || 1;
  const entries = Object.entries(S.languages).sort((a, b) => b[1] - a[1]);
  let inner = "";
  let filled = [];
  for (const [name, size] of entries) {
    const n = Math.round((size / total) * 100);
    for (let k = 0; k < n; k++) filled.push(name);
  }
  filled = filled.slice(0, 100);
  for (let i = 0; i < 100; i++) {
    const x = 40 + (i % 10) * 26, y = 60 + Math.floor(i / 10) * 20;
    const on = i < filled.length;
    inner += cell(x, y, 22, on ? t.shades[4] : t.shades[0], i * 0.02, on);
  }
  entries.forEach(([name, size], i) => {
    const pct = ((size / total) * 100).toFixed(1);
    inner += text(340, 80 + i * 30, `${name}  ${pct}%`, 16, t.text, 1 + i * 0.2);
  });
  inner += label(t, 460, 40);
  return wrap(630, 300, t, inner);
}

// ---------- 6. Streak: lưới năm đóng góp ----------
function streak(t) {
  let inner = "";
  const max = Math.max(1, ...S.weeks.flat());
  S.weeks.forEach((week, w) => {
    week.forEach((c, d) => {
      const lvl = c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4));
      inner += cell(40 + w * 20, 60 + d * 18, 16, t.shades[lvl], w * 0.02, lvl >= 3);
    });
  });
  inner += text(40, 200, `Total ${S.total} · Current ${S.current} days · Longest ${S.longest} days`, 16, t.text, 2);
  inner += label(t, 980, 30);
  return wrap(1280, 230, t, inner);
}

// ---------- 7. Projects: mỗi dự án một thẻ riêng ----------
function project(t, p) {
  const inner =
    text(30, 50, p.name, 20, t.text, 0.2) +
    text(30, 90, p.desc, 14, t.muted, 0.6) +
    text(30, 150, `● ${p.lang}   ${p.tags.map((x) => `#${x}`).join(" ")}`, 14, t.muted, 1);
  return wrap(630, 180, t, inner);
}

// ---------- 8. Links: mỗi nút một thẻ ----------
function link(t, l) {
  return wrap(300, 70, t, text(30, 44, `${l.label} ↗`, 18, t.text, 0.2));
}

// ---------- 9. Footer ----------
function footer(t) {
  let inner = text(30, 40, "git push origin main", 16, t.text, 0);
  for (let i = 0; i < 50; i++) {
    inner += cell(30 + i * 20, 60, 16, t.shades[i % 5 === 4 ? 4 : 2], i * 0.04, true);
  }
  inner += text(30, 100, "Everything up-to-date", 14, t.muted, 2.2);
  return wrap(1280, 120, t, inner);
}

// ---------- Ghi file ----------
const cardsDir = path.join(here, "cards");
await fs.mkdir(cardsDir, { recursive: true });

const names = [];
async function emit(name, fn) {
  names.push(name);
  for (const [mode, t] of Object.entries(THEMES)) {
    const svg = await fn(t, mode);
    await fs.writeFile(path.join(cardsDir, `${name}-${mode}.svg`), svg);
  }
}

await emit("header", (t) => header(t));
await emit("about", (t) => about(t));
await emit("stack", (t) => stack(t));
await emit("stats", (t) => stats(t));
await emit("languages", (t) => languages(t));
await emit("streak", (t) => streak(t));
for (let i = 0; i < cfg.projects.length; i++) {
  await emit(`project-${i + 1}`, (t) => project(t, cfg.projects[i]));
}
for (let i = 0; i < cfg.links.length; i++) {
  await emit(`link-${i + 1}`, (t) => link(t, cfg.links[i]));
}
await emit("footer", (t) => footer(t));

// ---------- README.md ----------
const pic = (name, alt) => `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">
  <img src="profile/cards/${name}-light.svg" alt="${alt}" width="100%">
</picture>`;

const pair = (a, b) => `<table><tr><td width="49%">${a}</td><td width="49%">${b}</td></tr></table>`;

const projects = cfg.projects.map((p, i) => `<a href="https://github.com/${cfg.username}/${p.name}">${pic(`project-${i + 1}`, `Project ${p.name}`)}</a>`);
const links = cfg.links.map((l, i) => `<a href="${l.url}">${pic(`link-${i + 1}`, l.label)}</a>`);

const readme = `${pic("header", cfg.fullName)}

${pic("about", "About")}

${pic("stack", "Stack")}

${pair(pic("stats", "Stats"), pic("languages", "Languages"))}

${pic("streak", "Streak")}

${pair(projects[0] ?? "", projects[1] ?? "")}
${pair(projects[2] ?? "", projects[3] ?? "")}

${links.join("\n")}

${pic("footer", "Footer")}
`;

await fs.writeFile(path.join(root, "README.md"), readme);
console.log(`Đã vẽ ${names.length} thẻ (sáng/tối) vào profile/cards/ và ghi README.md${SAMPLE ? " — đang dùng dữ liệu mẫu" : ""}`);
