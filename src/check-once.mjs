import { fetchPressureSignal, buildStatusMessage } from "./pressure.mjs";
try { const result = await fetchPressureSignal(); console.log(JSON.stringify(result, null, 2)); console.log(buildStatusMessage(result)); } catch (err) { console.error(err); process.exit(1); }
