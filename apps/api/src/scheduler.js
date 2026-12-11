import cron from "node-cron";
import SearchProfile from "./models/SearchProfile.js";
import Activity from "./models/Activity.js";
import { runDiscovery } from "./services/discovery.js";

export function startScheduler() {
  if (String(process.env.DAILY_DISCOVERY_ENABLED).toLowerCase() !== "true") {
    console.log("Daily discovery scheduler disabled (DAILY_DISCOVERY_ENABLED != true)");
    return;
  }
  const [hour, minute] = (process.env.DAILY_DISCOVERY_TIME || "09:00").split(":").map(Number);
  if (!Number.isInteger(hour)||hour<0||hour>23||!Number.isInteger(minute)||minute<0||minute>59) {
    console.error("Invalid DAILY_DISCOVERY_TIME"); return;
  }
  cron.schedule(`${minute} ${hour} * * *`, async () => {
    console.log("Daily discovery cycle started");
    const profiles = await SearchProfile.find({enabled:true,dailyEnabled:true});
    for (const profile of profiles) {
      try {
        const result = await runDiscovery(profile);
        profile.lastRunAt = new Date(); profile.lastRunCount = result.inserted; profile.lastRunStatus = "success";
        await profile.save();
      } catch (error) {
        profile.lastRunAt = new Date(); profile.lastRunStatus = "error"; await profile.save();
        await Activity.create({type:"error",message:`${profile.name}: ${error.message}`});
      }
    }
  }, { timezone: process.env.APP_TIMEZONE || "Asia/Kolkata" });
  console.log(`Daily scheduler active: ${hour}:${String(minute).padStart(2,"0")} (${process.env.APP_TIMEZONE || "Asia/Kolkata"})`);
}
