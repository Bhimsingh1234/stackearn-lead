import mongoose from "mongoose";
const schema = new mongoose.Schema({
  lead: { type: mongoose.Schema.Types.ObjectId, ref: "Lead", required: true, index: true },
  recipient: { type: String, required: true },
  subject: { type: String, required: true },
  body: { type: String, required: true },
  status: { type: String, enum: ["PENDING_APPROVAL", "APPROVED", "SENT", "REJECTED"], default: "PENDING_APPROVAL", index: true },
  approvedAt: Date,
  sentAt: Date,
  providerMessageId: String,
  createdBy: { type: String, default: "dashboard" }
}, { timestamps: true });
export default mongoose.model("OutreachDraft", schema);
