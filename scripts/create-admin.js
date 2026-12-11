import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../.env") });
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../apps/api/src/models/User.js";

const { MONGODB_URI, ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD } = process.env;
if (!MONGODB_URI || !ADMIN_EMAIL || !ADMIN_NAME || !ADMIN_PASSWORD) {
  console.error("Set MONGODB_URI, ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD in the shell for this one-time command.");
  process.exit(1);
}
if (ADMIN_PASSWORD.length < 12 || !/[a-z]/.test(ADMIN_PASSWORD) || !/[A-Z]/.test(ADMIN_PASSWORD) || !/[0-9]/.test(ADMIN_PASSWORD) || !/[^A-Za-z0-9]/.test(ADMIN_PASSWORD)) {
  console.error("ADMIN_PASSWORD must be at least 12 characters and include upper/lowercase, a number and a symbol.");
  process.exit(1);
}
try {
  await mongoose.connect(MONGODB_URI);
  await User.createIndexes();
  if (await User.countDocuments()) throw new Error("An account already exists. Bootstrap is disabled after the first user.");
  await User.create({ email: ADMIN_EMAIL.toLowerCase(), name: ADMIN_NAME, passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12), role: "admin", active: true });
  console.log(`Initial administrator created: ${ADMIN_EMAIL}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
