import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import User from "../models/User.js";
import { clearSessionCookie, requireAuth, requireCsrf, requireRole, setSessionCookie, signSession } from "../middleware/auth.js";

const router=Router();
const loginLimiter=rateLimit({windowMs:15*60*1000,limit:6,standardHeaders:"draft-7",legacyHeaders:false,message:{success:false,message:"Too many sign-in attempts. Try again in 15 minutes."}});
const passwordSchema=z.string().min(12).max(128).regex(/[a-z]/,"Password must include a lowercase letter").regex(/[A-Z]/,"Password must include an uppercase letter").regex(/[0-9]/,"Password must include a number").regex(/[^A-Za-z0-9]/,"Password must include a symbol");
router.get("/status",async(_req,res,next)=>{try{const count=await User.countDocuments();res.json({success:true,setupRequired:count===0});}catch(e){next(e);}});
router.post("/login",loginLimiter,async(req,res,next)=>{
  try{
    const data=z.object({email:z.string().email().max(254),password:z.string().min(1).max(128)}).parse(req.body);
    const user=await User.findOne({email:data.email.toLowerCase()}).select("+passwordHash");
    if(!user || !user.active || !(await bcrypt.compare(data.password,user.passwordHash))) return res.status(401).json({success:false,message:"Email or password is incorrect."});
    user.lastLoginAt=new Date();await user.save();
    const session=signSession(user);setSessionCookie(res,session.token);
    res.json({success:true,csrfToken:session.csrf,user:{id:user._id,email:user.email,name:user.name,role:user.role}});
  }catch(e){next(e);}
});
router.use(requireAuth,requireCsrf);
router.get("/me",async(req,res)=>{
  res.json({success:true,csrfToken:req.auth.csrf,user:{id:req.auth.user._id,email:req.auth.user.email,name:req.auth.user.name,role:req.auth.user.role}});
});
router.post("/logout",async(req,res,next)=>{try{await User.updateOne({_id:req.auth.user._id},{$inc:{sessionVersion:1}});clearSessionCookie(res);res.json({success:true});}catch(e){next(e);}});
router.get("/users",requireRole("admin"),async(_req,res,next)=>{try{const users=await User.find().select("email name role active lastLoginAt createdAt").sort({createdAt:-1}).lean();res.json({success:true,users});}catch(e){next(e);}});
router.post("/users",requireRole("admin"),async(req,res,next)=>{
  try{
    const data=z.object({email:z.string().email().max(254),name:z.string().min(2).max(100),password:passwordSchema,role:z.enum(["admin","staff"]).default("staff")}).parse(req.body);
    const user=await User.create({email:data.email.toLowerCase(),name:data.name,passwordHash:await bcrypt.hash(data.password,12),role:data.role});
    res.status(201).json({success:true,user:{id:user._id,email:user.email,name:user.name,role:user.role,active:user.active}});
  }catch(e){if(e.code===11000)return res.status(409).json({success:false,message:"A user with this email already exists."});next(e);}
});
router.patch("/users/:id",requireRole("admin"),async(req,res,next)=>{
  try{
    const data=z.object({active:z.boolean().optional(),role:z.enum(["admin","staff"]).optional(),name:z.string().min(2).max(100).optional(),password:passwordSchema.optional()}).refine(v=>Object.keys(v).length>0).parse(req.body);
    if(req.params.id===String(req.auth.user._id) && data.active===false) return res.status(400).json({success:false,message:"You cannot deactivate your own account."});
    if(req.params.id===String(req.auth.user._id) && data.role && data.role!=="admin") return res.status(400).json({success:false,message:"You cannot remove your own administrator role."});
    const existing=await User.findById(req.params.id);
    if(!existing)return res.status(404).json({success:false,message:"User not found."});
    const removesActiveAdmin=existing.role==="admin" && existing.active && ((data.active===false)||(data.role==="staff"));
    if(removesActiveAdmin && await User.countDocuments({role:"admin",active:true})<=1) return res.status(409).json({success:false,message:"At least one active administrator must remain."});
    const revokeSessions=!!data.password || (data.active!==undefined && data.active!==existing.active) || (data.role!==undefined && data.role!==existing.role);
    const update={...data,...(revokeSessions?{sessionVersion:(existing.sessionVersion||0)+1}:{})};if(data.password){update.passwordHash=await bcrypt.hash(data.password,12);delete update.password;update.passwordChangedAt=new Date();}
    const user=await User.findByIdAndUpdate(req.params.id,update,{new:true,runValidators:true}).select("email name role active lastLoginAt");
    res.json({success:true,user});
  }catch(e){next(e);}
});
router.delete("/users/:id",requireRole("admin"),async(req,res,next)=>{
  try{
    if(req.params.id===String(req.auth.user._id))return res.status(400).json({success:false,message:"You cannot delete your own account."});
    const user=await User.findById(req.params.id);if(!user)return res.status(404).json({success:false,message:"User not found."});
    if(user.role==="admin" && user.active && await User.countDocuments({role:"admin",active:true})<=1)return res.status(409).json({success:false,message:"At least one active administrator must remain."});
    await user.deleteOne();res.json({success:true});
  }catch(e){next(e);}
});
export default router;
