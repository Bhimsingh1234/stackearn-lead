import Lead from "../models/Lead.js";
import Activity from "../models/Activity.js";
import { placesTextSearch } from "./places.js";

export async function runDiscovery(profile) {
  const target = Math.min(500, Math.max(1, Number(profile.targetCount || 100)));
  const cities = Array.isArray(profile.cities) && profile.cities.length ? profile.cities : [profile.city];
  const variants = [
    profile.category,
    `${profile.category} companies`,
    `${profile.category} businesses`
  ];
  const unique = new Map();
  let requests = 0;
  let pages = 0;

  // Conservative cap: up to three Places pages per query; Google limits still apply.
  outer: for (const city of cities) {
    for (const variant of variants) {
      let token = null;
      for (let page = 0; page < 3; page++) {
        const response = await placesTextSearch({
          ...profile, city, category: variant, pageSize: 20, pageToken: token
        });
        requests += 1;
        pages += 1;
        for (const record of response.results) {
          if (record.placeId && !unique.has(record.placeId)) unique.set(record.placeId, record);
        }
        if (unique.size >= target) break outer;
        if (!response.nextPageToken) break;
        token = response.nextPageToken;
      }
    }
  }

  const records = [...unique.values()].slice(0, target);
  let inserted = 0, existing = 0;
  for (const record of records) {
    const found = await Lead.findOne({ placeId: record.placeId }).select("_id firstDiscoveredAt");
    if (found) {
      await Lead.updateOne({ _id: found._id }, { $set: { lastDiscoveredAt: new Date() } });
      existing += 1;
    } else {
      await Lead.create(record);
      inserted += 1;
    }
  }
  await Activity.create({
    type: "discovery",
    message: `${profile.name || profile.category}: ${records.length} unique results; ${inserted} new; ${existing} previously known.`,
    meta: { industry: profile.industry, cities, inserted, existing, requests, pages, target }
  });
  return { received: records.length, inserted, existing, requests, pages, target, targetReached: records.length >= target };
}
