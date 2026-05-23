import express from "express";
import { config } from "./config.mjs";
import { readState } from "./state.mjs";
import { checkAndMaybeAlert, startScheduler, stopScheduler } from "./scheduler.mjs";
const app = express();
const authorized = req => !config.dashboardToken || req.query.token === config.dashboardToken;
function requireToken(req, res, next) { if (!authorized(req)) return res.status(401).send("Unauthorized. Missing or invalid dashboard token."); next(); }
app.get("/health", (req,res)=>res.json({ ok:true, at:new Date().toISOString() }));
app.get("/api/readings", requireToken, async (req,res)=>res.json({
  ok:true,
  config:{ location:"Waleska, GA", latitude:config.latitude, longitude:config.longitude, thresholdInHg:config.dropThresholdInHg,
    checkEveryMinutes:config.checkEveryMinutes, alertCooldownMinutes:config.alertCooldownMinutes, alertChannel:config.alertChannel },
  state: await readState()
}));
app.post("/api/check-now", requireToken, async (req,res)=>{ checkAndMaybeAlert().catch(()=>{}); res.json({ ok:true, message:"Manual check started." }); });
app.get("/", requireToken, (req,res)=>{
res.type("html").send(`<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Waleska Fishing Pressure Dashboard</title>
<style>
:root{--bg:#06130d;--text:#eafff2;--muted:#9db7a8;--green:#35ff7f;--yellow:#ffd166;--red:#ff5f6d;--line:rgba(255,255,255,.13)}
*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:radial-gradient(circle at 20% 10%,rgba(53,255,127,.14),transparent 28%),linear-gradient(180deg,#030805,var(--bg) 55%,#030805);color:var(--text);min-height:100vh;padding:24px}.wrap{max-width:1180px;margin:0 auto}header{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:18px}h1{font-size:clamp(30px,5vw,56px);line-height:.95;margin:0;letter-spacing:-.05em}.sub{color:var(--muted);margin-top:10px;max-width:760px;line-height:1.5}.badge{border:1px solid var(--line);border-radius:999px;padding:10px 14px;color:var(--muted);white-space:nowrap;background:rgba(255,255,255,.04)}.grid{display:grid;grid-template-columns:1.1fr .9fr;gap:16px}@media(max-width:880px){.grid{grid-template-columns:1fr}header{display:block}.badge{display:inline-block;margin-top:12px}}.card{border:1px solid var(--line);border-radius:24px;padding:20px;background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.025));box-shadow:0 0 40px rgba(53,255,127,.10)}.big{font-size:clamp(48px,9vw,96px);line-height:.9;letter-spacing:-.07em;font-weight:900;margin:8px 0}.verdict{font-size:clamp(21px,3vw,34px);font-weight:850;letter-spacing:-.04em;margin:0}.reason{color:var(--muted);line-height:1.5}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:18px}@media(max-width:650px){.metrics{grid-template-columns:1fr}}.metric{border:1px solid var(--line);border-radius:18px;padding:14px;background:rgba(0,0,0,.18)}.label{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.08em}.value{font-size:30px;font-weight:850;letter-spacing:-.04em;margin-top:5px}button{border:0;border-radius:15px;padding:12px 14px;font-weight:850;background:var(--green);color:#021008;cursor:pointer}table{width:100%;border-collapse:collapse;margin-top:8px}th,td{padding:11px 8px;border-bottom:1px solid var(--line);text-align:left;font-size:14px}th{color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.08em}.good{color:var(--green)}.watch{color:var(--yellow)}.wait{color:var(--red)}.small{font-size:12px;color:var(--muted)}.error{color:var(--red);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px}
</style></head><body><div class="wrap">
<header><div><h1>Waleska Fishing Pressure</h1><div class="sub">Live pressure trend readings for the fishing alert worker. Refreshes automatically every 60 seconds.</div></div><div class="badge" id="lastUpdated">Loading…</div></header>
<div class="grid"><section class="card"><div class="small" id="statusLine">Loading latest reading…</div><div class="big" id="score">--</div><p class="verdict" id="verdict">Loading…</p><p class="reason" id="reason"></p><div class="metrics"><div class="metric"><div class="label">Current</div><div class="value" id="current">--</div><div class="small">inHg</div></div><div class="metric"><div class="label">3h trend</div><div class="value" id="trend3">--</div><div class="small">negative = falling</div></div><div class="metric"><div class="label">6h trend</div><div class="value" id="trend6">--</div><div class="small">confirmation trend</div></div></div><div style="margin-top:16px"><button onclick="checkNow()">Check now</button></div></section>
<section class="card"><h2 style="margin-top:0">Settings</h2><div id="settings" class="small"></div><h2>Next Hours</h2><div id="nextHours" class="small"></div></section></div>
<section class="card" style="margin-top:16px"><h2 style="margin-top:0">Recent Readings</h2><table><thead><tr><th>Time</th><th>Signal</th><th>Current</th><th>3h</th><th>6h</th><th>Score</th></tr></thead><tbody id="rows"></tbody></table></section>
<section class="card" style="margin-top:16px"><h2 style="margin-top:0">Recent Errors</h2><div id="errors" class="small">None</div></section>
</div><script>
const TOKEN=new URLSearchParams(location.search).get("token")||""; const apiUrl="/api/readings"+(TOKEN?"?token="+encodeURIComponent(TOKEN):""); const checkUrl="/api/check-now"+(TOKEN?"?token="+encodeURIComponent(TOKEN):"");
function fmtTime(iso){return iso?new Date(iso).toLocaleString([],{dateStyle:"short",timeStyle:"short"}):"--"} function cls(level){return level==="good"?"good":level==="watch"?"watch":"wait"}
async function load(){const res=await fetch(apiUrl); if(!res.ok){document.getElementById("verdict").textContent="Could not load dashboard";document.getElementById("reason").textContent=await res.text();return}
const data=await res.json(), readings=data.state.readings||[], latest=readings[0]; document.getElementById("lastUpdated").textContent=data.state.lastCheckAt?"Last check "+fmtTime(data.state.lastCheckAt):"No checks yet";
document.getElementById("settings").innerHTML=\`Location: \${data.config.location}<br>Check every: \${data.config.checkEveryMinutes} minutes<br>Alert threshold: \${data.config.thresholdInHg} inHg over 3h<br>Cooldown: \${data.config.alertCooldownMinutes} minutes<br>Channel: \${data.config.alertChannel}\`;
if(latest){document.getElementById("statusLine").innerHTML='<span class="'+cls(latest.level)+'">'+latest.level.toUpperCase()+'</span> · '+latest.status;document.getElementById("score").textContent=latest.score;document.getElementById("verdict").textContent=latest.title;document.getElementById("reason").textContent=latest.reason;document.getElementById("current").textContent=latest.currentInHg.toFixed(2);document.getElementById("trend3").textContent=latest.threeHourChangeInHg.toFixed(2);document.getElementById("trend6").textContent=latest.sixHourChangeInHg.toFixed(2);document.getElementById("nextHours").textContent=latest.nextHoursInHg.map(x=>x.toFixed(2)).join(" → ")}
document.getElementById("rows").innerHTML=readings.map(r=>\`<tr><td>\${fmtTime(r.checkedAt)}</td><td class="\${cls(r.level)}">\${r.level.toUpperCase()}</td><td>\${r.currentInHg.toFixed(2)}</td><td>\${r.threeHourChangeInHg.toFixed(2)}</td><td>\${r.sixHourChangeInHg.toFixed(2)}</td><td>\${r.score}</td></tr>\`).join("");
const errors=data.state.errors||[]; document.getElementById("errors").innerHTML=errors.length?errors.map(e=>'<div class="error">['+fmtTime(e.at)+'] '+e.message+'</div>').join(""):"None";}
async function checkNow(){await fetch(checkUrl,{method:"POST"});setTimeout(load,2000)} load(); setInterval(load,60000);
</script></body></html>`);
});
const server=app.listen(config.port, async()=>{console.log(`[${new Date().toISOString()}] Web server listening on port ${config.port}`); await startScheduler();});
const shutdown=()=>{stopScheduler(); server.close(()=>process.exit(0));}; process.on("SIGTERM",shutdown); process.on("SIGINT",shutdown);
