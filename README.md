# Waleska Fishing Alert Web Service

This Render-ready version sends Discord alerts and hosts a private dashboard with recent readings.

## Local setup

```bash
npm install
cp .env.example .env
```

Fill in `DISCORD_WEBHOOK_URL`, then run:

```bash
npm run test-discord
npm run check
npm start
```

Local dashboard:

```txt
http://localhost:3000/?token=IagBR0cyNnMSFY-sGb0GjWNs
```

## Render deployment

Deploy this as a **Web Service**, not a Background Worker.

Build command:

```txt
npm install
```

Start command:

```txt
npm start
```

Use a Starter or higher always-on plan if you want the 15-minute checks to be dependable. A sleeping free web service can miss checks.

Environment variables:

```txt
ALERT_CHANNEL=discord
DISCORD_WEBHOOK_URL=your_discord_webhook_url
LATITUDE=34.317968
LONGITUDE=-84.552951
TIMEZONE=America/New_York
DROP_THRESHOLD_INHG=0.04
CHECK_EVERY_MINUTES=15
ALERT_COOLDOWN_MINUTES=120
SEND_STARTUP_ALERT=true
MAX_READINGS=96
DASHBOARD_TOKEN=IagBR0cyNnMSFY-sGb0GjWNs
PUBLIC_BASE_URL=https://your-render-service.onrender.com
```

After the first deploy, copy the Render URL, set `PUBLIC_BASE_URL` to that exact URL, and redeploy. Alerts will then include your dashboard link.
