import { sendAlert } from "./alerts.mjs";
import { dashboardUrl, config } from "./config.mjs";
try { const url = config.publicBaseUrl ? dashboardUrl("/") : "Dashboard URL will be available after PUBLIC_BASE_URL is set."; console.log(await sendAlert(`🎣 Test from Waleska Fishing Alert Web Service. Discord alerts are connected.\n\nDashboard: ${url}`, "discord")); } catch (err) { console.error(err); process.exit(1); }
