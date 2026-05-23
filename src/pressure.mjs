import { config } from "./config.mjs";
const HPA_TO_INHG = 0.0295299830714;
const toInHg = hpa => hpa * HPA_TO_INHG;
function nearestHourIndex(times) {
  const now = Date.now();
  let best = 0, diff = Infinity;
  times.forEach((t,i)=>{ const d = Math.abs(new Date(t).getTime() - now); if (d < diff) { diff=d; best=i; }});
  return best;
}
export function classifyPressureWindow({ current, p3, p6, nextPressures, threshold }) {
  const drop3 = p3 - current, drop6 = p6 - current;
  const stillFalling = nextPressures.slice(0,4).every((p,i,a)=> i===0 || p <= a[i-1] + 0.004);
  const sharpDrop = drop3 <= -threshold;
  const steadyDrop = drop6 <= -(threshold * 1.6);
  const alreadyBottoming = nextPressures[3] > nextPressures[2] + 0.007 || nextPressures[4] > nextPressures[3] + 0.007;
  let score = 35;
  if (drop3 < 0) score += Math.min(35, Math.abs(drop3) * 540);
  if (drop6 < 0) score += Math.min(20, Math.abs(drop6) * 170);
  if (stillFalling) score += 10;
  if (alreadyBottoming) score -= 20;
  score = Math.max(0, Math.min(100, Math.round(score)));
  if ((sharpDrop || steadyDrop) && stillFalling && !alreadyBottoming) return {
    level:"good", score, shouldAlert:true, title:"GO FISH — pressure is actively dropping",
    reason:`Pressure is forecast to fall ${Math.abs(drop3).toFixed(2)} inHg over the next 3 hours and is still trending down.`
  };
  if (drop3 < -0.015 || drop6 < -0.03) return {
    level:"watch", score, shouldAlert:false, title:"WATCH — pressure is falling, but not strong enough yet",
    reason:"Pressure is drifting lower, but it has not crossed the alert threshold or the curve may be flattening."
  };
  return { level:"wait", score, shouldAlert:false, title:"WAIT — no strong falling-pressure window", reason:"Pressure is flat, rising, or already close to bottoming." };
}
export async function fetchPressureSignal() {
  const params = new URLSearchParams({
    latitude:String(config.latitude), longitude:String(config.longitude),
    hourly:"pressure_msl,precipitation_probability,wind_speed_10m",
    current:"pressure_msl", forecast_days:"2", timezone:config.timezone
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
  if (!res.ok) throw new Error(`Open-Meteo request failed: ${res.status} ${res.statusText}`);
  const data = await res.json();
  if (!data?.hourly?.time?.length || !data?.hourly?.pressure_msl?.length) throw new Error("Open-Meteo response did not include hourly pressure data.");
  const times = data.hourly.time, pressuresHpa = data.hourly.pressure_msl, pressures = pressuresHpa.map(toInHg);
  const i = nearestHourIndex(times);
  const current = toInHg(data.current?.pressure_msl ?? pressuresHpa[i]);
  const p3 = pressures[Math.min(i+3, pressures.length-1)];
  const p6 = pressures[Math.min(i+6, pressures.length-1)];
  const nextPressures = pressures.slice(i, i+7);
  const signal = classifyPressureWindow({ current, p3, p6, nextPressures, threshold: config.dropThresholdInHg });
  return {
    checkedAt:new Date().toISOString(),
    location:{ name:"Waleska, GA", latitude:config.latitude, longitude:config.longitude },
    pressure:{
      currentInHg:Number(current.toFixed(2)),
      threeHourChangeInHg:Number((p3-current).toFixed(2)),
      sixHourChangeInHg:Number((p6-current).toFixed(2)),
      nextHoursInHg:nextPressures.map(p=>Number(p.toFixed(2)))
    },
    thresholdInHg:config.dropThresholdInHg,
    signal
  };
}
export function buildAlertMessage(result, dataUrl = "") {
  const { pressure, signal } = result;
  const lines = [
    "🎣 Waleska fishing pressure alert", signal.title, signal.reason,
    `Now: ${pressure.currentInHg.toFixed(2)} inHg`,
    `3h trend: ${pressure.threeHourChangeInHg.toFixed(2)} inHg`,
    `6h trend: ${pressure.sixHourChangeInHg.toFixed(2)} inHg`,
    `Score: ${signal.score}/100`
  ];
  if (dataUrl) lines.push("", `Latest readings: ${dataUrl}`);
  return lines.join("\n");
}
export function buildStatusMessage(result) {
  const { pressure, signal } = result;
  return `${signal.level.toUpperCase()} | ${pressure.currentInHg.toFixed(2)} inHg | 3h ${pressure.threeHourChangeInHg.toFixed(2)} | 6h ${pressure.sixHourChangeInHg.toFixed(2)} | score ${signal.score}`;
}
