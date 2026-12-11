import mongoose from "mongoose";
const schema = new mongoose.Schema({
  name: { type: String, required: true },
  industry: { type: String, required: true, enum: ["Real Estate", "Healthcare", "Education"] },
  category: { type: String, required: true },
  city: { type: String, required: true },
  cities: { type: [String], default: [] },
  state: { type: String, default: "Rajasthan" },
  enabled: { type: Boolean, default: true },
  dailyEnabled: { type: Boolean, default: true },
  targetCount: { type: Number, default: 100, min: 1, max: 500 },
  lastRunAt: Date, lastRunCount: { type: Number, default: 0 }, lastRunStatus: String
}, { timestamps: true });
export default mongoose.model("SearchProfile", schema);
