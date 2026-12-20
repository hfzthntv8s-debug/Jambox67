// Downloads ALL album covers once into ./covers (Node 18+).
// Usage: node fetch-covers.mjs   (safe to run again, it skips existing files)
import fs from "fs";
const songs = JSON.parse(fs.readFileSync("songs.json", "utf8"));
fs.mkdirSync("covers", { recursive: true });
const manPath = "covers/manifest.json";
const man = fs.existsSync(manPath) ? JSON.parse(fs.readFileSync(manPath, "utf8")) : {};
const miss = [];
const cvN=s=>s.toLowerCase().replace(/[\(\[].*?[\)\]]/g,"").split(" - ")[0].replace(/[^\p{L}\p{N}]/gu,"");
const cvSingle=/ - (single|ep)\s*$/i,cvDlx=/deluxe|expanded|\bedition\b|remaster|anniversary|bonus|collector|platinum|\btour\b|\blive\b|\bversion\b|reissue|extended|\bspecial\b|\bsuper\b/i,cvComp=/greatest|best of|\bhits\b|now that'?s|compilation|essential|collection|anthology|karaoke|tribute/i;
function cvPick(res,a){const k=a[4].toLowerCase().replace(/^the /,"").split(/\W+/)[0],nt=cvN(a[0]);
let c=res.filter(x=>x.artworkUrl100&&(x.artistName||"").toLowerCase().includes(k)&&cvN(x.trackName||"")===nt);
if(!c.length)c=res.filter(x=>x.artworkUrl100&&(x.artistName||"").toLowerCase().includes(k));
if(!c.length)return null;
const nm=x=>x.collectionName||"",va=x=>/various/i.test(x.collectionArtistName||""),bad=x=>cvSingle.test(nm(x))||cvDlx.test(nm(x))||cvComp.test(nm(x))||va(x);
let p=c.filter(x=>!bad(x));if(!p.length)p=c.filter(x=>!cvSingle.test(nm(x))&&!cvComp.test(nm(x))&&!va(x));if(!p.length)p=c;
p.sort((x,y)=>Date.parse(x.releaseDate||"2100")-Date.parse(y.releaseDate||"2100"));return p[0]}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url, tries = 3) {
  for (let t = 0; t < tries; t++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
      if (r.status === 403 || r.status === 429) { console.log("rate limited, waiting 60s"); await sleep(60000); }
      else break;
    } catch (e) { await sleep(2000); }
  }
  return null;
}

for (const s of songs) {
  const f = `covers/${s.i}.jpg`;
  if (fs.existsSync(f)) { man[s.i] = true; continue; }
  const q = encodeURIComponent(s.artist + " " + s.title);
  const r = await get(`https://itunes.apple.com/search?term=${q}&entity=song&limit=25`);
  if (!r) { miss.push(s); await sleep(3100); continue; }
  const d = await r.json();
  const m = cvPick(d.results || [], [s.title, "", "", "", s.artist]);
  if (!m) { console.log("no match:", s.artist, "-", s.title); miss.push(s); await sleep(3100); continue; }
  const img = await get(m.artworkUrl100.replace("100x100", "600x600"));
  if (img) {
    fs.writeFileSync(f, Buffer.from(await img.arrayBuffer()));
    man[s.i] = true;
    console.log("ok", s.i, s.artist, "-", s.title);
    fs.writeFileSync(manPath, JSON.stringify(man));
  }
  await sleep(3100); // stay under Apple's ~20 requests/minute
}
fs.writeFileSync(manPath, JSON.stringify(man));
fs.writeFileSync("covers/missing.txt", miss.map(s => s.i + " " + s.artist + " - " + s.title).join("\n"));
console.log("done. missing:", miss.length);
