import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config.mjs";
const statePath = path.resolve(process.cwd(), "state.json");
const defaultState = { lastAlertAt:null, lastSignalLevel:null, lastCheckAt:null, lastStatus:null, readings:[], errors:[] };
export async function readState() {
  try { return { ...defaultState, ...JSON.parse(await fs.readFile(statePath, "utf8")) }; }
  catch { return { ...defaultState }; }
}
export async function writeState(nextState) { await fs.writeFile(statePath, JSON.stringify(nextState, null, 2)); }
export function cooldownHasPassed(lastAlertAt, cooldownMinutes) {
  if (!lastAlertAt) return true;
  return Date.now() - new Date(lastAlertAt).getTime() > cooldownMinutes * 60 * 1000;
}
export async function appendReading(result, status) {
  const state = await readState();
  const reading = {
    checkedAt: result.checkedAt, status, level: result.signal.level, score: result.signal.score,
    title: result.signal.title, reason: result.signal.reason,
    currentInHg: result.pressure.currentInHg,
    threeHourChangeInHg: result.pressure.threeHourChangeInHg,
    sixHourChangeInHg: result.pressure.sixHourChangeInHg,
    nextHoursInHg: result.pressure.nextHoursInHg,
    thresholdInHg: result.thresholdInHg
  };
  const next = { ...state, readings:[reading, ...(state.readings||[])].slice(0, config.maxReadings),
    lastCheckAt: result.checkedAt, lastSignalLevel: result.signal.level, lastStatus: status };
  await writeState(next);
  return next;
}
export async function appendError(errorMessage) {
  const state = await readState();
  await writeState({ ...state, errors:[{ at:new Date().toISOString(), message:errorMessage }, ...(state.errors||[])].slice(0,20) });
}
