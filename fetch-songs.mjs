// Downloads ALL songs of every artist in the game (Node 18+).
// Usage: node fetch-songs.mjs
// Needs songs.json next to it. Creates songs-extra.js (+ songs-extra.json)
// and, if jambox-offline.html is next to it, a ready-to-play jambox-offline-full.html.
// Safe to re-run: existing entries keep their order, only new songs get appended.
import fs from "fs";
const base = JSON.parse(fs.readFileSync("songs.json", "utf8"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const norm = s => s.toLowerCase().replace(/[\(\[].*?[\)\]]/g, "").split(" - ")[0].replace(/[^\p{L}\p{N}]/gu, "");
const bad = /\b(live|remix|karaoke|instrumental|acoustic|demo|version|edit|mix|remaster(ed)?|commentary|reprise|intro|outro|skit|interlude)\b/i;
const artists = [...new Set(base.map(s => s.artist))];
const have = new Set(base.map(s => norm(s.artist) + "|" + norm(s.title)));
const extra = fs.existsSync("songs-extra.json") ? JSON.parse(fs.readFileSync("songs-extra.json", "utf8")) : [];
extra.forEach(([a, t]) => have.add(norm(a) + "|" + norm(t)));

async function get(url) {
  for (let t = 0; t < 4; t++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r.json();
      if (r.status === 403 || r.status === 429) { console.log("rate limited, waiting 60s"); await sleep(60000); }
      else await sleep(3000);
    } catch (e) { await sleep(3000); }
  }
  return null;
}

for (const ar of artists) {
  const d = await get(`https://itunes.apple.com/search?term=${encodeURIComponent(ar)}&entity=song&attribute=artistTerm&limit=200`);
  if (!d) { console.log("failed:", ar); await sleep(3100); continue; }
  let n = 0;
  for (const x of d.results || []) {
    const full = x.artistName || "";
    const first = full.split(/,|&| feat\.? /i)[0];
    if (norm(full) !== norm(ar) && norm(first) !== norm(ar)) continue;
    const t = x.trackName || "";
    if (!t) continue;
    const extraPart = (t.match(/[\(\[].*?[\)\]]/g) || []).join(" ") + " " + t.split(" - ").slice(1).join(" ");
    if (bad.test(extraPart)) continue;
    const k = norm(ar) + "|" + norm(t);
    if (have.has(k)) continue;
    have.add(k); extra.push([ar, t]); n++;
  }
  console.log(ar, "+" + n);
  fs.writeFileSync("songs-extra.json", JSON.stringify(extra));
  await sleep(3100); // stay under Apple's ~20 requests/minute
}

const js = "window.EXTRA=" + JSON.stringify(extra) + ";";
fs.writeFileSync("songs-extra.js", js);
const tag = '<script src="songs-extra.js"></script>';
for (const f of ["jambox-offline.html", "index.html"]) {
  if (!fs.existsSync(f)) continue;
  const h = fs.readFileSync(f, "utf8");
  if (!h.includes(tag)) continue;
  fs.writeFileSync(f.replace(".html", "-full.html"), h.replace(tag, () => "<script>" + js.replace(/<\//g, "<\\/") + "</script>"));
  console.log("wrote", f.replace(".html", "-full.html"));
}
console.log("done. extra songs:", extra.length);
