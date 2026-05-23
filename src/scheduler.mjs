import { config, dashboardUrl, validateConfigForChannel } from "./config.mjs";
import { fetchPressureSignal, buildAlertMessage, buildStatusMessage } from "./pressure.mjs";
import { sendAlert } from "./alerts.mjs";
import { readState, writeState, cooldownHasPassed, appendReading, appendError } from "./state.mjs";
let running = false, started = false, interval = null;
const log = msg => console.log(`[${new Date().toISOString()}] ${msg}`);
export async function checkAndMaybeAlert() {
  if (running) return log("Previous check still running; skipping this cycle.");
  running = true;
  try {
    const result = await fetchPressureSignal();
    const status = buildStatusMessage(result);
    const stateBefore = await readState();
    log(status);
    let sentAlert = false;
    if (result.signal.shouldAlert) {
      if (cooldownHasPassed(stateBefore.lastAlertAt, config.alertCooldownMinutes)) {
        const url = config.publicBaseUrl ? dashboardUrl("/") : "";
        log(await sendAlert(buildAlertMessage(result, url)));
        sentAlert = true;
      } else log("Good fishing signal detected, but alert cooldown is still active.");
    }
    const nextState = await appendReading(result, status);
    if (sentAlert) await writeState({ ...nextState, lastAlertAt: result.checkedAt });
  } catch (err) {
    log(`ERROR: ${err.message}`);
    await appendError(err.message);
  } finally { running = false; }
}
export async function startScheduler() {
  if (started) return;
  started = true;
  validateConfigForChannel();
  log("Waleska Fishing Alert Web Service started.");
  log(`Alert channel: ${config.alertChannel}`);
  log(`Checking every ${config.checkEveryMinutes} minutes. Alert threshold: ${config.dropThresholdInHg} inHg over 3 hours.`);
  if (config.publicBaseUrl) log(`Dashboard: ${dashboardUrl("/")}`);
  if (config.sendStartupAlert) {
    try {
      const url = config.publicBaseUrl ? dashboardUrl("/") : "Dashboard URL will be available after PUBLIC_BASE_URL is set.";
      log(`Startup alert sent. ${await sendAlert(`🎣 Waleska Fishing Alert Web Service is live.\n\nDashboard: ${url}`)}`);
    } catch (err) { log(`Startup alert failed: ${err.message}`); }
  }
  await checkAndMaybeAlert();
  interval = setInterval(checkAndMaybeAlert, Math.max(5, config.checkEveryMinutes) * 60 * 1000);
}
export function stopScheduler() { if (interval) clearInterval(interval); }
