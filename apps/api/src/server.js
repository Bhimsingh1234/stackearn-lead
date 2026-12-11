import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import mongoSanitize from "express-mongo-sanitize";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import routes from "./routes/index.js";
import authRoutes from "./routes/auth.js";
import { requireAuth, requireCsrf } from "./middleware/auth.js";
import { startScheduler } from "./scheduler.js";
import User from "./models/User.js";

const envPath = resolve(dirname(fileURLToPath(import.meta.url)), "../../../.env");
dotenv.config({ path: envPath });
const PORT = Number(process.env.PORT || 5001);
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) { console.error("MONGODB_URI is required"); process.exit(1); }
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 48) { console.error("JWT_SECRET must be a random secret of at least 48 characters"); process.exit(1); }
const cookieSameSite=String(process.env.COOKIE_SAME_SITE||"strict").toLowerCase();
if(!["strict","lax","none"].includes(cookieSameSite)){console.error("COOKIE_SAME_SITE must be strict, lax or none");process.exit(1);}
if(process.env.NODE_ENV==="production" && !String(process.env.DASHBOARD_ORIGIN||"").startsWith("https://")){console.error("DASHBOARD_ORIGIN must be the exact HTTPS dashboard origin in production");process.exit(1);}

const app = express();
app.disable("x-powered-by");
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" }, hsts: process.env.NODE_ENV === "production" ? { maxAge: 31536000, includeSubDomains: true, preload: false } : false }));
const allowedOrigins = new Set([process.env.DASHBOARD_ORIGIN, ...(process.env.CORS_ORIGINS || "").split(","), process.env.EXTENSION_ORIGIN].filter(Boolean).map(v=>v.trim()));
app.use(cors({ origin(origin, callback) { if (!origin || allowedOrigins.has(origin)) return callback(null, true); return callback(new Error("Origin is not allowed by CORS")); }, credentials: true, methods: ["GET","POST","PATCH","DELETE","OPTIONS"], allowedHeaders: ["Content-Type","X-CSRF-Token"] }));
app.use(express.json({ limit: "256kb", strict: true }));
app.use(mongoSanitize({ replaceWith: "_" }));
app.use(cookieParser());
app.use("/api/v1", rateLimit({ windowMs: 60*1000, limit: 180, standardHeaders: "draft-7", legacyHeaders: false, message: { success:false, message:"Too many requests. Please slow down." } }));
app.get("/api/v1/health", (_req,res) => res.json({ success:true, service:"StackEarn Lead Acquisition API", database:mongoose.connection.readyState===1?"connected":"disconnected", time:new Date().toISOString() }));
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1", (req,res,next)=>{
  // Email unsubscribe is a public, token-protected endpoint. Health is mounted above.
  if (req.method === "GET" && /^\/marketing\/unsubscribe\/[a-f0-9]+$/i.test(req.path)) return next();
  return requireAuth(req,res,err=>{ if(err)return next(err); return requireCsrf(req,res,next); });
});
app.use("/api/v1", routes);
app.use((err,_req,res,_next) => {
  const status = err.name === "ZodError" ? 400 : (err.status || 500);
  if (status >= 500) console.error("API error:", err.message);
  res.status(status).json({ success:false, message: status>=500 ? "Server error. Check API logs." : err.message, details: err.name === "ZodError" ? err.issues : undefined });
});
async function startServer(){
  try{
    await mongoose.connect(MONGODB_URI,{serverSelectionTimeoutMS:15000, autoIndex: process.env.NODE_ENV !== "production"});
    await User.createIndexes();
    app.listen(PORT,()=>{console.log(`StackEarn API listening on ${PORT}`);startScheduler();});
  }catch(error){console.error("Startup failed:",error.message);process.exit(1);}
}
startServer();
process.on("SIGINT",async()=>{await mongoose.disconnect();process.exit(0);});
process.on("SIGTERM",async()=>{await mongoose.disconnect();process.exit(0);});
