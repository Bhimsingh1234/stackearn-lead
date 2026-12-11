import { randomBytes, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";

const COOKIE_NAME = "se_session";
export function sessionCookieName(){ return COOKIE_NAME; }
export function signSession(user){
  const csrf = cryptoRandom();
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 48) throw new Error("JWT_SECRET must be at least 48 characters.");
  const token = jwt.sign({ sub: String(user._id), role: user.role, sv: user.sessionVersion || 0, csrf }, secret, { expiresIn: "8h", issuer: "stackearn-api", audience: "stackearn-dashboard" });
  return { token, csrf };
}
function cryptoRandom(){ return randomBytes(32).toString("hex"); }
export function setSessionCookie(res, token){
  res.cookie(COOKIE_NAME, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: process.env.COOKIE_SAME_SITE || "strict", path: "/api/v1", maxAge: 8*60*60*1000 });
}
export function clearSessionCookie(res){
  res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: process.env.COOKIE_SAME_SITE || "strict", path: "/api/v1" });
}
export async function requireAuth(req,res,next){
  try{
    const token=req.cookies?.[COOKIE_NAME];
    if(!token) return res.status(401).json({success:false,message:"Authentication required. Please sign in."});
    const payload=jwt.verify(token,process.env.JWT_SECRET,{issuer:"stackearn-api",audience:"stackearn-dashboard"});
    const User=(await import("../models/User.js")).default;
    const user=await User.findById(payload.sub).select("email name role active passwordChangedAt sessionVersion").lean();
    if(!user || !user.active) return res.status(401).json({success:false,message:"Session is no longer valid."});
    if((payload.sv||0)!==(user.sessionVersion||0)) return res.status(401).json({success:false,message:"This session has been revoked. Please sign in again."});
    if(user.passwordChangedAt && payload.iat*1000 < new Date(user.passwordChangedAt).getTime()) return res.status(401).json({success:false,message:"Password changed. Please sign in again."});
    req.auth={user,csrf:payload.csrf};
    next();
  }catch{
    return res.status(401).json({success:false,message:"Session expired or invalid. Please sign in again."});
  }
}
export function requireRole(...roles){
  return (req,res,next)=>{
    if(!req.auth?.user || !roles.includes(req.auth.user.role)) return res.status(403).json({success:false,message:"Administrator permission required."});
    next();
  };
}
export function requireCsrf(req,res,next){
  if(["GET","HEAD","OPTIONS"].includes(req.method)) return next();
  const header=req.get("x-csrf-token");
  const expected=req.auth?.csrf||"";
  const supplied=header||"";
  const valid=expected.length===supplied.length && expected.length>0 && timingSafeEqual(Buffer.from(expected),Buffer.from(supplied));
  if(!valid) return res.status(403).json({success:false,message:"CSRF validation failed. Refresh your session and retry."});
  next();
}
