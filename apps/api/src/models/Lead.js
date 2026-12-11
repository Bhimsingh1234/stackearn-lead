import mongoose from "mongoose";

const schema = new mongoose.Schema({
  placeId: { type: String, unique: true, sparse: true, index: true },
  businessName: { type: String, required: true, index: true },
  industry: { type: String, enum: ["Real Estate", "Healthcare", "Education"], required: true, index: true },
  businessType: String,
  address: String,
  city: { type: String, index: true },
  state: { type: String, default: "Rajasthan" },
  country: { type: String, default: "India" },
  website: String,
  websiteStatus: { type: String, enum: ["available", "not_found", "not_checked"], default: "not_checked" },
  phone: String,
  email: String,
  emailStatus: { type: String, enum: ["verified", "unverified", "not_found", "not_checked"], default: "not_checked", index: true },
  emailVerifiedAt: Date,
  emailVerificationSource: String,
  marketingConsent: { type: Boolean, default: false, index: true },
  marketingConsentAt: Date,
  marketingConsentSource: String,
 unsubscribeToken: { type: String, select: false },
  socialProfiles: [{ platform: String, url: String, sourceUrl: String }],
  socialStatus: { type: String, enum: ["found", "not_found", "not_checked"], default: "not_checked" },
  sourceProvider: String,
  sourceUrl: String,
  discoveredAt: { type: Date, default: Date.now, index: true },
  firstDiscoveredAt: { type: Date, default: Date.now, index: true },
  lastDiscoveredAt: { type: Date, default: Date.now, index: true },
  googleRating: Number,
  googleReviewCount: Number,
  googleListingDate: { type: Date, default: null },
  googleListingDateStatus: { type: String, enum: ["verified", "not_available", "unverified"], default: "not_available" },
  leadStatus: { type: String, enum: ["NEW", "REVIEWED", "QUALIFIED", "CONTACTED", "REPLIED", "MEETING", "PROPOSAL", "WON", "LOST"], default: "NEW", index: true },
  outreachStatus: { type: String, enum: ["NOT_READY", "DRAFT_PENDING", "APPROVED", "SENT", "SUPPRESSED"], default: "NOT_READY" },
  qualificationScore: { type: Number, default: 0 },
  qualificationNotes: String,
  notes: String,
  capturedFromUrl: String
}, { timestamps: true });

schema.index({ industry: 1, city: 1, createdAt: -1 });
schema.index({ websiteStatus: 1, emailStatus: 1, leadStatus: 1 });
export default mongoose.model("Lead", schema);
