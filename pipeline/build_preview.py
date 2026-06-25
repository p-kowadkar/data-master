"""
Build a self-contained, double-click preview (atlas_preview.html) from atlas.json.

Throwaway visual-direction prototype: territory -> city -> destination browsing
with the L1-L5 depth switcher, ChatGPT-palette/parchment styling. Data is inlined
so the file opens with no server and no build step.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
atlas = json.loads((ROOT / "pipeline" / "out" / "atlas.json").read_text(encoding="utf-8"))
data = json.dumps(atlas, ensure_ascii=False).replace("</", "<\\/")

HTML = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AI Atlas — Preview</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/highlightjs/cdn-release@11.9.0/build/styles/atom-one-dark.min.css">
<style>
:root{
  --void-900:#0d0f14; --void-850:#11141b; --void-800:#161a22; --void-700:#1f2530; --void-600:#2b323f;
  --parch-100:#f4ead2; --parch-200:#e9ddbf; --parch-300:#d8c8a0; --parch-400:#b9a47c;
  --brass-100:#ffe9b0; --brass-300:#e8c267; --brass-500:#c79a3e; --brass-700:#8a6a26;
  --ink-900:#241d12; --ink-700:#4a3f2c; --ink-500:#6f6149;
  --onbg-100:#ece6d6; --onbg-300:#b7b0a0; --onbg-500:#7d7768;
  --d1:#d8b25a; --d2:#b8a85e; --d3:#8fa36a; --d4:#6f9bd1; --d5:#9c7bd1;
  --font-display:"Cinzel",Georgia,serif; --font-body:"Inter",system-ui,sans-serif; --font-mono:"JetBrains Mono",monospace;
}
*{box-sizing:border-box}
html,body{margin:0;height:100%}
body{
  background:
    radial-gradient(1200px 600px at 80% -10%, #16202e 0%, transparent 60%),
    radial-gradient(900px 500px at 0% 110%, #1a1510 0%, transparent 55%),
    var(--void-900);
  color:var(--onbg-100); font-family:var(--font-body); line-height:1.65;
}
a{color:inherit;text-decoration:none}
.wrap{max-width:1180px;margin:0 auto;padding:0 24px 80px}

/* top bar */
header.bar{position:sticky;top:0;z-index:10;background:linear-gradient(180deg,rgba(13,15,20,.96),rgba(13,15,20,.78));
  border-bottom:1px solid var(--void-600);backdrop-filter:blur(6px)}
.bar-in{max-width:1180px;margin:0 auto;display:flex;align-items:center;gap:18px;padding:14px 24px}
.wordmark{font-family:var(--font-display);font-weight:700;letter-spacing:.06em;color:var(--brass-300);font-size:1.25rem;white-space:nowrap}
.wordmark small{display:block;font-family:var(--font-body);font-weight:500;letter-spacing:.22em;font-size:.52rem;color:var(--onbg-500);text-transform:uppercase}
.search{flex:1;max-width:560px}
.search input{width:100%;background:var(--void-800);border:1px solid var(--void-600);border-radius:10px;
  color:var(--onbg-100);padding:10px 14px;font-family:inherit;font-size:.92rem;outline:none}
.search input:focus{border-color:var(--brass-500);box-shadow:0 0 0 3px rgba(199,154,62,.15)}
.count{color:var(--onbg-500);font-size:.8rem;white-space:nowrap}

/* breadcrumbs */
.crumbs{display:flex;gap:8px;align-items:center;color:var(--onbg-500);font-size:.85rem;margin:26px 0 18px;flex-wrap:wrap}
.crumbs a:hover{color:var(--brass-300)}
.crumbs .sep{color:var(--void-600)}

/* hero title */
h1.page{font-family:var(--font-display);font-weight:700;color:var(--brass-300);letter-spacing:.04em;
  font-size:2.3rem;margin:.1em 0 .15em;line-height:1.15}
.tagline{color:var(--onbg-300);font-size:1.02rem;max-width:70ch;margin-bottom:8px}
.tags{display:flex;gap:7px;flex-wrap:wrap;margin:12px 0 4px}
.tag{font-size:.66rem;letter-spacing:.08em;text-transform:uppercase;color:var(--brass-100);
  border:1px solid var(--brass-700);background:rgba(138,106,38,.15);padding:3px 9px;border-radius:999px}

/* grids / cards */
.grid{display:grid;gap:16px}
.terr-grid{grid-template-columns:repeat(auto-fill,minmax(280px,1fr))}
.node-grid{grid-template-columns:repeat(auto-fill,minmax(320px,1fr))}
.card{position:relative;background:linear-gradient(180deg,var(--void-800),var(--void-850));
  border:1px solid var(--void-600);border-radius:14px;padding:18px 18px 16px;overflow:hidden;
  transition:transform .18s cubic-bezier(.22,.61,.36,1),border-color .18s,box-shadow .18s;cursor:pointer}
.card:hover{transform:translateY(-3px);border-color:var(--brass-500);box-shadow:0 12px 40px -14px rgba(0,0,0,.8)}
.card .stripe{position:absolute;left:0;top:0;bottom:0;width:5px}
.card h3{font-family:var(--font-display);font-weight:600;letter-spacing:.03em;margin:.1em 0 .35em;font-size:1.18rem;color:var(--parch-100)}
.card .nid{font-family:var(--font-mono);font-size:.72rem;color:var(--onbg-500)}
.card p{margin:.3em 0 0;color:var(--onbg-300);font-size:.9rem}
.card .meta{display:flex;align-items:center;gap:10px;margin-top:12px}
.pips{display:flex;gap:4px}
.pip{width:9px;height:9px;border-radius:50%;background:var(--void-700);border:1px solid var(--void-600)}
.pip.on{box-shadow:0 0 0 1px rgba(0,0,0,.3) inset}
.terr-name{font-family:var(--font-display)}
.terr-count{color:var(--onbg-500);font-size:.8rem}

/* depth switcher */
.switch{display:flex;gap:6px;flex-wrap:wrap;margin:22px 0 6px;border-bottom:1px solid var(--void-600);padding-bottom:14px}
.stop{flex:1;min-width:120px;text-align:left;background:var(--void-850);border:1px solid var(--void-600);
  border-radius:10px;padding:9px 12px;cursor:pointer;transition:.16s;color:var(--onbg-300)}
.stop:hover{border-color:var(--brass-500)}
.stop.active{background:linear-gradient(180deg,#241d10,#1a160d);border-color:var(--brass-500);color:var(--brass-100)}
.stop .lv{font-family:var(--font-mono);font-size:.7rem;letter-spacing:.06em;display:block;color:var(--brass-300)}
.stop .nm{font-family:var(--font-display);font-size:.95rem;font-weight:600;display:block;margin-top:1px}
.stop .sub{font-size:.7rem;color:var(--onbg-500)}
.stop[data-l="1"].active{border-color:var(--d1)} .stop[data-l="2"].active{border-color:var(--d2)}
.stop[data-l="3"].active{border-color:var(--d3)} .stop[data-l="4"].active{border-color:var(--d4)}
.stop[data-l="5"].active{border-color:var(--d5)}

/* content panel = parchment */
.panel{background:linear-gradient(180deg,var(--parch-200),var(--parch-300));color:var(--ink-900);
  border:1px solid var(--brass-500);border-radius:14px;padding:30px 34px;margin-top:18px;
  box-shadow:0 14px 44px -18px rgba(0,0,0,.7)}
.panel h1,.panel h2,.panel h3,.panel h4{font-family:var(--font-display);color:var(--ink-900);letter-spacing:.02em;margin-top:1.4em}
.panel h2{font-size:1.4rem} .panel h3{font-size:1.15rem}
.panel p,.panel li{color:var(--ink-700)} .panel strong{color:var(--ink-900)}
.panel a{color:#8a5a1e;text-decoration:underline}
.panel code{font-family:var(--font-mono);background:rgba(36,29,18,.08);padding:1px 5px;border-radius:4px;font-size:.86em}
.panel pre{background:#0e1116;color:#e6e6e6;border:1px solid var(--void-600);border-radius:10px;
  padding:16px 18px;overflow:auto;font-family:var(--font-mono);font-size:.82rem;line-height:1.5}
.panel pre code{background:none;padding:0;color:inherit}
.panel table{border-collapse:collapse;margin:1em 0;font-size:.88rem}
.panel th,.panel td{border:1px solid var(--parch-400);padding:5px 10px;text-align:left}
.panel th{background:rgba(138,106,38,.12)}
.panel blockquote{border-left:3px solid var(--brass-500);margin:1em 0;padding:.2em 1em;color:var(--ink-700);font-style:italic}
.katex{color:var(--ink-900)}
.empty{color:var(--onbg-500);padding:40px;text-align:center;font-style:italic}
.foot{margin-top:50px;color:var(--onbg-500);font-size:.8rem;text-align:center;border-top:1px solid var(--void-600);padding-top:18px}
.hint{color:var(--onbg-500);font-size:.82rem;margin:-6px 0 18px}
</style>
</head>
<body>
<header class="bar"><div class="bar-in">
  <a href="#/" class="wordmark">AI ATLAS<small>Explore · Discover · Understand</small></a>
  <div class="search"><input id="q" placeholder="Search destinations… RLHF, Attention, RAG, Quantization…" autocomplete="off"></div>
  <span class="count" id="count"></span>
</div></header>
<main class="wrap" id="app"></main>

<script src="https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/highlightjs/cdn-release@11.9.0/build/highlight.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js"></script>
<script>
const ATLAS = __ATLAS_DATA__;
const DEPTHS = [
  {l:1,nm:"The Overlook",sub:"Intuition"},
  {l:2,nm:"The Workings",sub:"Mechanics"},
  {l:3,nm:"The Foundations",sub:"Math"},
  {l:4,nm:"The Archives",sub:"Research & History"},
  {l:5,nm:"The Forge",sub:"Code"},
];
const byId = Object.fromEntries(ATLAS.map(n=>[n.id,n]));
const hue = i => (i*137.508)%360;
const territories = (()=>{
  const m=new Map();
  ATLAS.forEach(n=>{ if(!m.has(n.territory_id)) m.set(n.territory_id,{id:n.territory_id,name:n.territory,nodes:[]}); m.get(n.territory_id).nodes.push(n); });
  return [...m.values()];
})();
territories.forEach((t,i)=>t.hue=hue(i));
const terrHue = id => { const i=territories.findIndex(t=>t.id===id); return hue(i<0?0:i); };
document.getElementById('count').textContent = ATLAS.length+" concepts · "+territories.length+" territories";

const el = document.getElementById('app');
const esc = s => (s||"").replace(/&/g,'&amp;').replace(/</g,'&lt;');
function pips(n){ return '<span class="pips">'+[1,2,3,4,5].map(l=>{const on=n.available_depths.includes('L'+l);
  return `<span class="pip${on?' on':''}" style="${on?`background:var(--d${l})`:''}"></span>`;}).join('')+'</span>'; }

function renderMarkdown(container, md){
  container.innerHTML = marked.parse(md||"");
  try{ renderMathInElement(container,{delimiters:[
    {left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}],throwOnError:false}); }catch(e){}
  container.querySelectorAll('pre code').forEach(b=>{ try{hljs.highlightElement(b);}catch(e){} });
}

function world(){
  el.innerHTML = `<div class="crumbs"><span>The Atlas of AI</span></div>
    <h1 class="page">The Atlas of AI</h1>
    <p class="tagline">${ATLAS.length} interconnected concepts across ${territories.length} territories. Choose a region to explore.</p>
    <p class="hint">This is a throwaway preview built from the real content — territory → city → destination, with the L1–L5 depth switcher. The real build is the Astro world map.</p>
    <div class="grid terr-grid">${territories.map(t=>`
      <a class="card" href="#/t/${t.id}">
        <span class="stripe" style="background:hsl(${t.hue} 34% 55%)"></span>
        <div class="nid">${t.nodes.length} destinations</div>
        <h3 class="terr-name">${esc(t.name)}</h3>
        <p>${esc(t.nodes.slice(0,4).map(n=>n.title).join(' · '))}${t.nodes.length>4?' …':''}</p>
      </a>`).join('')}</div>`;
}

function territory(id){
  const t = territories.find(x=>x.id===id); if(!t) return world();
  el.innerHTML = `<div class="crumbs"><a href="#/">World</a><span class="sep">▸</span><span>${esc(t.name)}</span></div>
    <h1 class="page">${esc(t.name)}</h1>
    <p class="tagline">${t.nodes.length} destinations in this territory.</p>
    <div class="grid node-grid">${t.nodes.map(n=>`
      <a class="card" href="#/n/${encodeURIComponent(n.id)}">
        <span class="stripe" style="background:hsl(${t.hue} 34% 55%)"></span>
        <div class="nid">${esc(n.id)}</div>
        <h3>${esc(n.title)}</h3>
        <p>${esc(n.tagline)}</p>
        <div class="meta">${pips(n)}<span class="terr-count">${n.tags.join(' · ')}</span></div>
      </a>`).join('')}</div>`;
}

function node(id){
  const n = byId[id]; if(!n) return world();
  const h = terrHue(n.territory_id);
  let cur = n.available_depths.includes('L1') ? 1 : parseInt(n.available_depths[0].slice(1));
  el.innerHTML = `
    <div class="crumbs"><a href="#/">World</a><span class="sep">▸</span>
      <a href="#/t/${n.territory_id}">${esc(n.territory)}</a><span class="sep">▸</span><span>${esc(n.title)}</span></div>
    <div class="nid" style="font-family:var(--font-mono);color:var(--onbg-500)">${esc(n.id)}</div>
    <h1 class="page" style="color:hsl(${h} 45% 62%)">${esc(n.title)}</h1>
    <p class="tagline">${esc(n.tagline)}</p>
    <div class="tags">${n.tags.map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div>
    <div class="switch" id="switch"></div>
    <div class="panel" id="panel"></div>`;
  const sw = document.getElementById('switch'), panel = document.getElementById('panel');
  sw.innerHTML = DEPTHS.map(d=>{ const has=n.available_depths.includes('L'+d.l);
    return `<button class="stop" data-l="${d.l}" ${has?'':'disabled style="opacity:.35;cursor:not-allowed"'}>
      <span class="lv">L${d.l}</span><span class="nm">${d.nm}</span><span class="sub">${d.sub}</span></button>`;}).join('');
  function show(l){ cur=l;
    [...sw.children].forEach(b=>b.classList.toggle('active',+b.dataset.l===l));
    const md = n.levels['L'+l];
    if(md){ panel.style.opacity=0; setTimeout(()=>{ renderMarkdown(panel,md); panel.style.transition='opacity .24s'; panel.style.opacity=1; },80); }
    else panel.innerHTML = '<div class="empty">This depth isn\'t charted for this destination yet.</div>';
  }
  [...sw.children].forEach(b=>{ if(!b.disabled) b.onclick=()=>show(+b.dataset.l); });
  show(cur);
  window.scrollTo(0,0);
}

function route(){
  const h = location.hash.slice(1) || '/';
  const m = h.match(/^\/(t|n)\/(.+)$/);
  if(!m) return world();
  if(m[1]==='t') territory(decodeURIComponent(m[2]));
  else node(decodeURIComponent(m[2]));
}
window.addEventListener('hashchange', route);

// search: filter to matching destinations
document.getElementById('q').addEventListener('input', e=>{
  const q = e.target.value.trim().toLowerCase();
  if(!q) return route();
  const hits = ATLAS.filter(n=>(n.title+' '+n.tagline+' '+n.id).toLowerCase().includes(q)).slice(0,60);
  el.innerHTML = `<div class="crumbs"><a href="#/">World</a><span class="sep">▸</span><span>Search</span></div>
    <h1 class="page">“${esc(e.target.value)}”</h1><p class="tagline">${hits.length} destinations</p>
    <div class="grid node-grid">${hits.map(n=>`
      <a class="card" href="#/n/${encodeURIComponent(n.id)}">
        <span class="stripe" style="background:hsl(${terrHue(n.territory_id)} 34% 55%)"></span>
        <div class="nid">${esc(n.id)} · ${esc(n.territory)}</div>
        <h3>${esc(n.title)}</h3><p>${esc(n.tagline)}</p>
        <div class="meta">${pips(n)}</div></a>`).join('')||'<p class="empty">No destinations found.</p>'}</div>`;
});

route();
document.querySelector('.wrap').insertAdjacentHTML('beforeend',
  '<div class="foot">AI Atlas — throwaway preview · '+ATLAS.length+' nodes parsed from real content · the real build is Astro + Starlight</div>');
</script>
</body>
</html>"""

out = ROOT / "atlas_preview.html"
out.write_text(HTML.replace("__ATLAS_DATA__", data), encoding="utf-8")
kb = out.stat().st_size // 1024
print(f"wrote {out}  ({kb} KB, {len(atlas)} nodes inlined)")
print("open it: double-click the file, or `start atlas_preview.html`")
