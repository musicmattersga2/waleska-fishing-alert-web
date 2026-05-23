import dotenv from "dotenv";
dotenv.config();
export const config = {
  alertChannel: process.env.ALERT_CHANNEL || "discord",
  discordWebhookUrl: process.env.DISCORD_WEBHOOK_URL,
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID,
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN,
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER,
  alertToNumber: process.env.ALERT_TO_NUMBER,
  latitude: Number(process.env.LATITUDE || 34.317968),
  longitude: Number(process.env.LONGITUDE || -84.552951),
  timezone: process.env.TIMEZONE || "America/New_York",
  dropThresholdInHg: Number(process.env.DROP_THRESHOLD_INHG || 0.04),
  checkEveryMinutes: Number(process.env.CHECK_EVERY_MINUTES || 15),
  alertCooldownMinutes: Number(process.env.ALERT_COOLDOWN_MINUTES || 120),
  sendStartupAlert: String(process.env.SEND_STARTUP_ALERT || "false").toLowerCase() === "true",
  publicBaseUrl: process.env.PUBLIC_BASE_URL || "",
  dashboardToken: process.env.DASHBOARD_TOKEN || "",
  maxReadings: Number(process.env.MAX_READINGS || 96),
  port: Number(process.env.PORT || 3000)
};
export function validateConfigForChannel(channel = config.alertChannel) {
  if (channel === "discord") {
    if (!config.discordWebhookUrl) throw new Error("Missing DISCORD_WEBHOOK_URL.");
    return;
  }
  if (channel === "sms") {
    const missing = [];
    if (!config.twilioAccountSid) missing.push("TWILIO_ACCOUNT_SID");
    if (!config.twilioAuthToken) missing.push("TWILIO_AUTH_TOKEN");
    if (!config.twilioFromNumber) missing.push("TWILIO_FROM_NUMBER");
    if (!config.alertToNumber) missing.push("ALERT_TO_NUMBER");
    if (missing.length) throw new Error(`Missing required SMS environment variables: ${missing.join(", ")}`);
    return;
  }
  throw new Error(`Unsupported ALERT_CHANNEL: ${channel}. Use "discord" or "sms".`);
}
export function dashboardUrl(path = "/") {
  const base = config.publicBaseUrl.replace(/\/$/, "");
  const tokenParam = config.dashboardToken ? `?token=${encodeURIComponent(config.dashboardToken)}` : "";
  return `${base}${path}${tokenParam}`;
}
