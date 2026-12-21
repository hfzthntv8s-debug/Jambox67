// Downloads ALL album covers once from Deezer into ./covers (Node 18+).
// Usage: node fetch-covers.mjs   (safe to run again, it skips existing files)
// Rule: always the ALBUM cover (not deluxe / compilation). Single/EP cover only if the song has no album.
import fs from "fs";
const songs = JSON.parse(fs.readFileSync("songs.json", "utf8"));
fs.mkdirSync("covers", { recursive: true });
const manPath = "covers/manifest.json";
const man = fs.existsSync(manPath) ? JSON.parse(fs.readFileSync(manPath, "utf8")) : {};
const miss = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const N = s => s.toLowerCase().replace(/[\(\[].*?[\)\]]/g, "").split(" - ")[0].replace(/[^\p{L}\p{N}]/gu, "");
const DLX = /deluxe|expanded|\bedition\b|remaster|anniversary|bonus|collector|platinum|\btour\b|\blive\b|\bversion\b|reissue|extended|\bspecial\b|\bsuper\b/i;
const COMP = /greatest|best of|\bhits\b|now that'?s|compilation|essential|collection|anthology|karaoke|tribute/i;

async function api(url) {
  for (let t = 0; t < 4; t++) {
    try {
      const r = await fetch(url);
      if (r.ok) { const d = await r.json(); if (d && d.error) { await sleep(6000); continue; } await sleep(220); return d; }
    } catch (e) {}
    await sleep(3000);
  }
  return null;
}
function best(info, fb) {
  const dt = x => Date.parse(x.release_date || "2100-01-01");
  const by = f => info.filter(f).sort((a, b) => dt(a) - dt(b))[0];
  const al = by(x => x.record_type == "album" && !DLX.test(x.title || "") && !COMP.test(x.title || ""))
    || by(x => x.record_type == "album" && !COMP.test(x.title || ""))
    || by(x => x.record_type == "single" || x.record_type == "ep") || info[0];
  return al ? (al.cover_xl || al.cover_big || al.cover_medium) : fb;
}
async function cover(s) {
  const k = s.artist.toLowerCase().replace(/^the /, "").split(/\W+/)[0], nt = N(s.title);
  let d = await api("https://api.deezer.com/search?q=" + encodeURIComponent(`artist:"${s.artist}" track:"${s.title}"`) + "&limit=25");
  let res = (d && d.data) || [];
  if (!res.length) { d = await api("https://api.deezer.com/search?q=" + encodeURIComponent(s.artist + " " + s.title) + "&limit=25"); res = (d && d.data) || []; }
  let c = res.filter(x => x.album && ((x.artist && x.artist.name) || "").toLowerCase().includes(k));
  const ex = c.filter(x => N(x.title || "") === nt || N(x.title_short || "") === nt);
  if (ex.length) c = ex;
  if (!c.length) return null;
  const ids = [...new Set(c.map(x => x.album.id))].slice(0, 8), info = [];
  for (const id of ids) { const al = await api("https://api.deezer.com/album/" + id); if (al && !al.error) info.push(al); }
  return best(info, c[0].album.cover_xl || c[0].album.cover_big);
}

for (const s of songs) {
  const f = `covers/${s.i}.jpg`;
  if (fs.existsSync(f)) { man[s.i] = true; continue; }
  const u = await cover(s);
  if (!u) { console.log("no match:", s.artist, "-", s.title); miss.push(s); continue; }
  try {
    const img = await fetch(u);
    if (img.ok) { fs.writeFileSync(f, Buffer.from(await img.arrayBuffer())); man[s.i] = true; console.log("ok", s.i, s.artist, "-", s.title); fs.writeFileSync(manPath, JSON.stringify(man)); }
  } catch (e) { miss.push(s); }
}
fs.writeFileSync(manPath, JSON.stringify(man));
fs.writeFileSync("covers/missing.txt", miss.map(s => s.i + " " + s.artist + " - " + s.title).join("\n"));
console.log("done. missing:", miss.length);
