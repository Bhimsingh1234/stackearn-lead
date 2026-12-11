import mongoose from "mongoose";
const schema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  role: { type: String, enum: ["admin", "staff"], default: "staff", index: true },
  active: { type: Boolean, default: true, index: true },
  lastLoginAt: Date,
  passwordChangedAt: Date,
  sessionVersion: { type: Number, default: 0 }
}, { timestamps: true });
export default mongoose.model("User", schema);
