import twilio from "twilio";
import { config, validateConfigForChannel } from "./config.mjs";
let twilioClient = null;
function getTwilioClient() {
  validateConfigForChannel("sms");
  if (!twilioClient) twilioClient = twilio(config.twilioAccountSid, config.twilioAuthToken);
  return twilioClient;
}
async function sendSms(body) {
  const client = getTwilioClient();
  const message = await client.messages.create({ body, from: config.twilioFromNumber, to: config.alertToNumber });
  return `Twilio SMS sent. SID: ${message.sid}`;
}
async function sendDiscord(body) {
  validateConfigForChannel("discord");
  const res = await fetch(config.discordWebhookUrl, {
    method:"POST", headers:{ "Content-Type":"application/json" },
    body: JSON.stringify({ username:"Fishing Pressure Watch", content: body })
  });
  if (!res.ok) throw new Error(`Discord webhook failed: ${res.status} ${res.statusText} ${await res.text()}`);
  return "Discord alert sent.";
}
export async function sendAlert(body, channel = config.alertChannel) {
  if (channel === "discord") return sendDiscord(body);
  if (channel === "sms") return sendSms(body);
  throw new Error(`Unsupported alert channel: ${channel}`);
}
