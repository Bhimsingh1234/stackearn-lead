import { Router } from "express";
import { z } from "zod";
import Lead from "../models/Lead.js";
import SearchProfile from "../models/SearchProfile.js";
import Activity from "../models/Activity.js";
import OutreachDraft from "../models/OutreachDraft.js";
import Campaign from "../models/Campaign.js";
import FollowUp from "../models/FollowUp.js";
import crypto from "node:crypto";
import { sendMarketingEmail } from "../services/email.js";
import { optionsPayload } from "../config/options.js";
import { runDiscovery } from "../services/discovery.js";
import mongoose from "mongoose";
import { requireRole } from "../middleware/auth.js";
import rateLimit from "express-rate-limit";

const router = Router();
const singleEmailLimiter=rateLimit({windowMs:60*60*1000,limit:25,standardHeaders:"draft-7",legacyHeaders:false,message:{success:false,message:"Single-email sending limit reached. Try again later."}});
const campaignSendLimiter=rateLimit({windowMs:60*60*1000,limit:5,standardHeaders:"draft-7",legacyHeaders:false,message:{success:false,message:"Campaign send limit reached. Try again later."}});
const statuses = ["NEW","REVIEWED","QUALIFIED","CONTACTED","REPLIED","MEETING","PROPOSAL","WON","LOST"];

router.get("/options", (_req,res) => res.json({ success:true, options:optionsPayload() }));

router.get("/leads/stats/summary", async (_req,res,next) => {
  try {
    const today = new Date(); today.setHours(0,0,0,0);
    const [total,todayCount,noWebsite,realEstate,healthcare,education,pendingDrafts] = await Promise.all([
      Lead.countDocuments(), Lead.countDocuments({ firstDiscoveredAt:{$gte:today} }),
      Lead.countDocuments({ websiteStatus:"not_found" }),
      Lead.countDocuments({ industry:"Real Estate" }), Lead.countDocuments({ industry:"Healthcare" }),
      Lead.countDocuments({ industry:"Education" }), OutreachDraft.countDocuments({status:"PENDING_APPROVAL"})
    ]);
    res.json({success:true,stats:{total,today:todayCount,noWebsite,realEstate,healthcare,education,pendingDrafts}});
  } catch(e) { next(e); }
});

router.get("/leads", async (req,res,next) => {
  try {
    const filter = {};
    for (const key of ["industry","city","leadStatus","websiteStatus","socialStatus","emailStatus"]) {
      if (req.query[key]) filter[key] = req.query[key];
    }
    if (req.query.q) filter.businessName = {$regex:String(req.query.q).slice(0,80),$options:"i"};
    if (req.query.from || req.query.to) {
      filter.firstDiscoveredAt = {};
      if (req.query.from) filter.firstDiscoveredAt.$gte = new Date(req.query.from);
      if (req.query.to) { const to = new Date(req.query.to); to.setHours(23,59,59,999); filter.firstDiscoveredAt.$lte = to; }
    }
    const page = Math.max(1, Number(req.query.page)||1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit)||20));
    const [leads,total] = await Promise.all([
      Lead.find(filter).sort({firstDiscoveredAt:-1,_id:-1}).skip((page-1)*limit).limit(limit).lean(),
      Lead.countDocuments(filter)
    ]);
    res.json({success:true,leads,total,page,limit,totalPages:Math.ceil(total/limit)});
  } catch(e) { next(e); }
});

async function permanentlyDeleteLeads(ids, actorId){
  const session=await mongoose.startSession();
  let deleted=0;
  try{
    await session.withTransaction(async()=>{
      const leads=await Lead.find({_id:{$in:ids}}).select("businessName").session(session).lean();
      if(!leads.length){deleted=0;return;}
      const names=leads.map(x=>x.businessName).filter(Boolean);
      await FollowUp.deleteMany({lead:{$in:ids}},{session});
      await OutreachDraft.deleteMany({lead:{$in:ids}},{session});
      await Campaign.updateMany({"recipients.lead":{$in:ids}},{$pull:{recipients:{lead:{$in:ids}}}},{session});
      await Campaign.deleteMany({recipients:{$size:0}},{session});
      const escapeRegex=value=>String(value).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
      const namePatterns=names.map(name=>new RegExp(`\\b${escapeRegex(name)}\\b`,"i"));
      const activityOr=[{lead:{$in:ids}},{"meta.leadId":{$in:ids.map(String)}},{"meta.leadIds":{$in:ids.map(String)}}];
      if(namePatterns.length) activityOr.push({message:{$in:namePatterns}});
      await Activity.deleteMany({$or:activityOr},{session});
      const result=await Lead.deleteMany({_id:{$in:ids}},{session});
      deleted=result.deletedCount||0;
    });
    if(deleted) await Activity.create({type:"security",message:`Administrator ${actorId} permanently deleted ${deleted} business lead(s) and their linked follow-ups, drafts, campaign recipients and attributable activity records.`,meta:{action:"LEADS_BULK_DELETE",count:deleted},actor:actorId});
    return deleted;
  } finally { await session.endSession(); }
}
router.delete("/leads/bulk-delete",requireRole("admin"),async(req,res,next)=>{
  try{
    const data=z.object({leadIds:z.array(z.string().regex(/^[a-f0-9]{24}$/i)).min(1).max(100),confirmation:z.literal("DELETE")}).parse(req.body);
    const ids=[...new Set(data.leadIds)].map(id=>new mongoose.Types.ObjectId(id));
    const deleted=await permanentlyDeleteLeads(ids,req.auth.user._id);
    res.json({success:true,deleted,message:`${deleted} lead(s) and linked records permanently deleted.`});
  }catch(e){next(e);}
});
router.delete("/leads/:id",requireRole("admin"),async(req,res,next)=>{
  try{
    if(req.body?.confirmation!=="DELETE")return res.status(400).json({success:false,message:"Explicit DELETE confirmation is required."});
    if(!/^[a-f0-9]{24}$/i.test(req.params.id))return res.status(400).json({success:false,message:"Invalid lead ID."});
    const deleted=await permanentlyDeleteLeads([new mongoose.Types.ObjectId(req.params.id)],req.auth.user._id);
    if(!deleted)return res.status(404).json({success:false,message:"Lead not found."});
    res.json({success:true,deleted,message:"Lead and linked records permanently deleted."});
  }catch(e){next(e);}
});

router.get("/leads/:id", async (req,res,next) => {
  try { const lead=await Lead.findById(req.params.id); if(!lead) return res.status(404).json({success:false,message:"Lead not found"}); res.json({success:true,lead}); }
  catch(e){next(e);}
});

router.patch("/leads/:id/status", async (req,res,next) => {
  try {
    const leadStatus=z.enum(statuses).parse(req.body.leadStatus);
    const lead=await Lead.findByIdAndUpdate(req.params.id,{leadStatus},{new:true});
    if(!lead) return res.status(404).json({success:false,message:"Lead not found"});
    await Activity.create({type:"lead",message:`${lead.businessName} status changed to ${leadStatus}`,lead:lead._id,meta:{leadId:String(lead._id)}});
    res.json({success:true,lead});
  } catch(e){next(e);}
});

router.post("/leads/:id/contact", async (req,res,next)=>{
  try{
    const data=z.object({channel:z.enum(["CALL","WHATSAPP","EMAIL"]),note:z.string().max(500).optional()}).parse(req.body);
    const lead=await Lead.findById(req.params.id);
    if(!lead)return res.status(404).json({success:false,message:"Lead not found"});
    if(data.channel==="CALL"&&!lead.phone)return res.status(400).json({success:false,message:"Lead has no phone number"});
    if(data.channel==="WHATSAPP"&&!lead.phone)return res.status(400).json({success:false,message:"Lead has no phone number"});
    if(data.channel==="EMAIL"&&(!lead.email||lead.emailStatus!=="verified"))return res.status(400).json({success:false,message:"Lead has no manually verified email"});
    if(!["WON","LOST"].includes(lead.leadStatus))lead.leadStatus="CONTACTED";
    await lead.save();
    await Activity.create({type:"contact",message:`${data.channel} contact initiated for ${lead.businessName}${data.note?`: ${data.note}`:""}`,lead:lead._id,meta:{leadId:String(lead._id)}});
    res.json({success:true,lead});
  }catch(e){next(e);}
});

router.patch("/leads/:id/email", async (req,res,next) => {
  try {
    const data=z.object({email:z.string().email().max(254),verified:z.boolean().default(false),source:z.string().max(500).optional()}).parse(req.body);
    if(data.verified&&!data.source) return res.status(400).json({success:false,message:"Provide the trusted source where this email was checked."});
    const lead=await Lead.findByIdAndUpdate(req.params.id,{email:data.email.toLowerCase(),emailStatus:data.verified?"verified":"unverified",emailVerifiedAt:data.verified?new Date():null,emailVerificationSource:data.verified?data.source:""},{new:true,runValidators:true});
    if(!lead)return res.status(404).json({success:false,message:"Lead not found"});
    await Activity.create({type:"lead",message:`Business email ${data.verified?"marked verified":"saved unverified"} for ${lead.businessName}`,lead:lead._id,meta:{leadId:String(lead._id)}});
    res.json({success:true,lead});
  }catch(e){next(e);}
});

router.post("/leads/:id/send-email",singleEmailLimiter, async (req,res,next)=>{
  try{
    const data=z.object({subject:z.string().min(3).max(180),body:z.string().min(20).max(10000)}).parse(req.body);
    const lead=await Lead.findById(req.params.id).select("+unsubscribeToken");
    if(!lead)return res.status(404).json({success:false,message:"Lead not found"});
    if(!lead.email||lead.emailStatus!=="verified")return res.status(400).json({success:false,message:"Add and manually verify this business email first."});
    if(!lead.marketingConsent)return res.status(400).json({success:false,message:"Record a genuine marketing permission before sending."});
    if(!process.env.AWS_REGION||!process.env.SES_FROM_EMAIL||!process.env.PUBLIC_API_URL)return res.status(503).json({success:false,message:"AWS SES sender, region and public HTTPS API URL must be configured."});
    const token=lead.unsubscribeToken||crypto.randomBytes(24).toString("hex");
    if(!lead.unsubscribeToken){lead.unsubscribeToken=token;await lead.save();}
    const base=process.env.PUBLIC_API_URL.replace(/\/$/,"");
    const subject=data.subject.replaceAll("{{business_name}}",lead.businessName);
    const body=data.body.replaceAll("{{business_name}}",lead.businessName);
    const messageId=await sendMarketingEmail({to:lead.email,subject,body,unsubscribeUrl:`${base}/api/v1/marketing/unsubscribe/${token}`});
    if(!["WON","LOST"].includes(lead.leadStatus))lead.leadStatus="CONTACTED";
    lead.outreachStatus="SENT";await lead.save();
    await Activity.create({type:"marketing",message:`Manual SES email accepted for ${lead.businessName}; MessageId ${messageId}`,lead:lead._id,meta:{leadId:String(lead._id)}});
    res.json({success:true,messageId,note:"SES accepted the send request; this does not confirm inbox delivery."});
  }catch(e){next(e);}
});

router.post("/discovery/search", async (req,res,next) => {
  try {
    const input=z.object({
      industry:z.enum(["Real Estate","Healthcare","Education"]),
      category:z.string().min(2).max(100),
      city:z.string().min(2).max(80).optional(),
      cities:z.array(z.string().min(2).max(80)).max(34).optional(),
      state:z.string().default("Rajasthan"),
      targetCount:z.number().int().min(1).max(500).default(100)
    }).refine(v => v.city || (v.cities && v.cities.length), "Select at least one city").parse(req.body);
    const result=await runDiscovery(input);
    res.json({success:true,query:input,...result});
  } catch(e){next(e);}
});

router.get("/profiles", async (_req,res,next) => { try{res.json({success:true,profiles:await SearchProfile.find().sort({createdAt:-1})});}catch(e){next(e);} });
router.post("/profiles", async (req,res,next) => {
  try {
    const data=z.object({
      name:z.string().min(2).max(100),industry:z.enum(["Real Estate","Healthcare","Education"]),
      category:z.string().min(2),city:z.string().min(2),cities:z.array(z.string()).optional(),
      state:z.string().default("Rajasthan"),dailyEnabled:z.boolean().default(true),
      targetCount:z.number().int().min(1).max(500).default(100)
    }).parse(req.body);
    const profile=await SearchProfile.create(data);
    await Activity.create({type:"profile",message:`Search profile created: ${profile.name}`});
    res.status(201).json({success:true,profile});
  } catch(e){next(e);}
});
router.patch("/profiles/:id", async (req,res,next) => {try{const profile=await SearchProfile.findByIdAndUpdate(req.params.id,req.body,{new:true,runValidators:true});if(!profile)return res.status(404).json({success:false,message:"Profile not found"});res.json({success:true,profile});}catch(e){next(e);}});
router.delete("/profiles/:id",requireRole("admin"), async (req,res,next) => {try{await SearchProfile.findByIdAndDelete(req.params.id);res.json({success:true});}catch(e){next(e);}});
router.post("/profiles/:id/run", async (req,res,next) => {try{const profile=await SearchProfile.findById(req.params.id);if(!profile)return res.status(404).json({success:false,message:"Profile not found"});const result=await runDiscovery(profile);profile.lastRunAt=new Date();profile.lastRunCount=result.inserted;profile.lastRunStatus="success";await profile.save();res.json({success:true,...result});}catch(e){next(e);}});

router.post("/leads/manual", async (req,res,next) => {
  try {
    const data=z.object({businessName:z.string().min(2).max(180),capturedFromUrl:z.string().url().optional(),website:z.string().url().optional(),industry:z.enum(["Real Estate","Healthcare","Education"]).default("Real Estate"),city:z.string().default("Jaipur"),state:z.string().default("Rajasthan"),notes:z.string().max(1000).optional()}).parse(req.body);
    const lead=await Lead.create({...data,sourceProvider:"Chrome Extension manual capture",websiteStatus:data.website?"available":"not_checked",discoveredAt:new Date(),firstDiscoveredAt:new Date(),lastDiscoveredAt:new Date()});
    await Activity.create({type:"extension",message:`Manually captured ${lead.businessName} from Chrome Extension`,lead:lead._id,meta:{leadId:String(lead._id)}});
    res.status(201).json({success:true,lead});
  } catch(e){next(e);}
});

router.get("/outreach/drafts", async (_req,res,next) => {try{const drafts=await OutreachDraft.find().populate("lead","businessName email city industry").sort({createdAt:-1}).limit(200);res.json({success:true,drafts});}catch(e){next(e);}});
router.post("/outreach/drafts", async (req,res,next) => {
  try {
    const data=z.object({leadId:z.string(),recipient:z.string().email(),subject:z.string().min(3).max(180),body:z.string().min(20).max(10000)}).parse(req.body);
    const lead=await Lead.findById(data.leadId); if(!lead)return res.status(404).json({success:false,message:"Lead not found"});
    if (!lead.email || lead.emailStatus !== "verified") return res.status(400).json({success:false,message:"A verified business email must be saved on the lead before creating an outreach draft."});
    if(lead.email.toLowerCase()!==data.recipient.toLowerCase()) return res.status(400).json({success:false,message:"Recipient does not match the lead saved email"});
    const draft=await OutreachDraft.create({lead:lead._id,recipient:data.recipient,subject:data.subject,body:data.body});
    lead.outreachStatus="DRAFT_PENDING"; await lead.save();
    await Activity.create({type:"outreach",message:`Email draft created for ${lead.businessName}; awaiting approval`,lead:lead._id,meta:{leadId:String(lead._id)}});
    res.status(201).json({success:true,draft});
  } catch(e){next(e);}
});
router.patch("/outreach/drafts/:id/decision", async (req,res,next) => {
  try {
    const decision=z.enum(["approve","reject"]).parse(req.body.decision);
    const draft=await OutreachDraft.findById(req.params.id);
    if(!draft)return res.status(404).json({success:false,message:"Draft not found"});
    if(draft.status!=="PENDING_APPROVAL")return res.status(409).json({success:false,message:"Draft is no longer pending"});
    draft.status=decision==="approve"?"APPROVED":"REJECTED";
    if(decision==="approve")draft.approvedAt=new Date();
    await draft.save();
    await Activity.create({type:"outreach",message:`Outreach draft ${decision}d. Create an approved Marketing campaign to send through SES.`});
    res.json({success:true,draft,sendEnabled:false});
  } catch(e){next(e);}
});

// Marketing prospect list: deliberately small set of high-value filters.
router.get("/marketing/leads", async (req,res,next) => {
  try {
    const filter={};
    if(req.query.industry) filter.industry=req.query.industry;
    if(req.query.city) filter.city=req.query.city;
    if(req.query.website==="missing") filter.websiteStatus="not_found";
    if(req.query.website==="present") filter.websiteStatus="available";
    if(req.query.status) filter.leadStatus=req.query.status;
    if(req.query.emailStatus) filter.emailStatus=req.query.emailStatus;
    if(req.query.emailReady==="true") {filter.emailStatus="verified";filter.marketingConsent=true;}
    if(req.query.q) filter.businessName={$regex:String(req.query.q).slice(0,80),$options:"i"};
    const page=Math.max(1,Number(req.query.page)||1);
    const limit=Math.min(100,Math.max(1,Number(req.query.limit)||20));
    const [leads,total]=await Promise.all([
      Lead.find(filter).select("businessName industry city address website websiteStatus phone email emailStatus emailVerificationSource marketingConsent marketingConsentAt leadStatus firstDiscoveredAt").sort({firstDiscoveredAt:-1,_id:-1}).skip((page-1)*limit).limit(limit).lean(),
      Lead.countDocuments(filter)
    ]);
    res.json({success:true,leads,total,page,limit,totalPages:Math.ceil(total/limit)});
  } catch(e){next(e);}
});

router.patch("/marketing/leads/:id/consent", async (req,res,next) => {
  try {
    const data=z.object({consent:z.boolean(),source:z.string().max(300).optional()}).parse(req.body);
    const update={marketingConsent:data.consent,marketingConsentAt:data.consent?new Date():null,marketingConsentSource:data.consent?(data.source||"Manually recorded by StackEarn"):null};
    if(data.consent) update.unsubscribeToken=crypto.randomBytes(24).toString("hex");
    const lead=await Lead.findByIdAndUpdate(req.params.id,update,{new:true});
    if(!lead)return res.status(404).json({success:false,message:"Lead not found"});
    await Activity.create({type:"marketing",message:`Marketing consent ${data.consent?"recorded":"withdrawn"} for ${lead.businessName}`,lead:lead._id,meta:{leadId:String(lead._id)}});
    res.json({success:true,lead});
  }catch(e){next(e);}
});

router.get("/marketing/campaigns", async (_req,res,next)=>{try{res.json({success:true,campaigns:await Campaign.find().sort({createdAt:-1}).limit(100).lean()});}catch(e){next(e);}});
router.post("/marketing/campaigns", async (req,res,next)=>{
  try{
    const data=z.object({name:z.string().min(3).max(140),channel:z.enum(["EMAIL","WHATSAPP"]),subject:z.string().max(180).optional(),body:z.string().min(20).max(10000),leadIds:z.array(z.string()).min(1).max(100)}).parse(req.body);
    if(data.channel==="WHATSAPP") return res.status(503).json({success:false,message:"WhatsApp Cloud API is not configured. Complete Meta Business, WABA, phone-number and template setup first."});
    const leads=await Lead.find({_id:{$in:data.leadIds}}).select("+unsubscribeToken");
    if(leads.length!==new Set(data.leadIds).size)return res.status(400).json({success:false,message:"Some selected leads were not found."});
    const invalid=leads.filter(l=>!l.email||l.emailStatus!=="verified"||!l.marketingConsent);
    if(invalid.length)return res.status(400).json({success:false,message:`${invalid.length} selected leads need a verified email and recorded marketing permission before campaign creation.`});
    const campaign=await Campaign.create({name:data.name,channel:"EMAIL",subject:data.subject||"A business enquiry from StackEarn IT Solutions",body:data.body,recipients:leads.map(l=>({lead:l._id,email:l.email,businessName:l.businessName}))});
    await Activity.create({type:"marketing",message:`Email campaign created: ${campaign.name} (${leads.length} recipients)`,meta:{leadIds:leads.map(l=>String(l._id))}});
    res.status(201).json({success:true,campaign});
  }catch(e){next(e);}
});
router.post("/marketing/campaigns/:id/send",campaignSendLimiter, async (req,res,next)=>{
  try{
    if(!process.env.AWS_REGION||!process.env.SES_FROM_EMAIL||!process.env.PUBLIC_API_URL) return res.status(503).json({success:false,message:"Email sending is not configured. Set AWS_REGION, SES_FROM_EMAIL and PUBLIC_API_URL on the API host."});
    const campaign=await Campaign.findOneAndUpdate({_id:req.params.id,status:"DRAFT",channel:"EMAIL"},{$set:{status:"SENDING",startedAt:new Date()}},{new:true});
    if(!campaign){const exists=await Campaign.exists({_id:req.params.id});if(!exists)return res.status(404).json({success:false,message:"Campaign not found"});return res.status(409).json({success:false,message:"Campaign has already started or is not sendable."});}
    let sent=0,failed=0;
    for(const recipient of campaign.recipients){
      try{
        const lead=await Lead.findById(recipient.lead).select("+unsubscribeToken");
        if(!lead||!lead.marketingConsent||lead.emailStatus!=="verified"||lead.email?.toLowerCase()!==recipient.email.toLowerCase()){
          recipient.status="SUPPRESSED";recipient.error="Consent or verified email missing";continue;
        }
        const token=lead.unsubscribeToken||crypto.randomBytes(24).toString("hex");
        if(!lead.unsubscribeToken){lead.unsubscribeToken=token;await lead.save();}
        const base=(process.env.PUBLIC_API_URL||"").replace(/\/$/,"");
        if(!base)throw new Error("PUBLIC_API_URL is required to include a working unsubscribe link.");
        const messageId=await sendMarketingEmail({to:recipient.email,subject:campaign.subject.replaceAll("{{business_name}}",recipient.businessName||"there"),body:campaign.body.replaceAll("{{business_name}}",recipient.businessName||"there"),unsubscribeUrl:`${base}/api/v1/marketing/unsubscribe/${token}`});
        recipient.status="SENT";recipient.sentAt=new Date();recipient.providerMessageId=messageId;sent++;
        await Lead.updateOne({_id:lead._id},{$set:{outreachStatus:"SENT",leadStatus:"CONTACTED"}});
      }catch(err){recipient.status="FAILED";recipient.error=String(err.message||err).slice(0,500);failed++;}
      await campaign.save();
    }
    campaign.status=failed?"PARTIAL":"COMPLETED";campaign.completedAt=new Date();await campaign.save();
    await Activity.create({type:"marketing",message:`Campaign ${campaign.name}: ${sent} accepted by SES, ${failed} failed`});
    res.json({success:true,campaign,sent,failed,note:"SES acceptance is not proof of inbox delivery. Configure SES event publishing/SNS for bounce and delivery events."});
  }catch(e){next(e);}
});
router.get("/marketing/unsubscribe/:token", async (req,res,next)=>{
  try{
    const lead=await Lead.findOne({unsubscribeToken:req.params.token}).select("+unsubscribeToken");
    if(!lead)return res.status(404).send("Invalid or expired unsubscribe link.");
    lead.marketingConsent=false;lead.marketingConsentAt=new Date();lead.marketingConsentSource="Unsubscribed via email link";lead.outreachStatus="SUPPRESSED";await lead.save();
    await Activity.create({type:"marketing",message:`Unsubscribe received for ${lead.businessName}`,lead:lead._id,meta:{leadId:String(lead._id)}});
    res.type("html").send("<h2>You have been unsubscribed</h2><p>StackEarn will not send further marketing emails to this address.</p>");
  }catch(e){next(e);}
});

router.get("/followups", async (_req,res,next)=>{
  try{
    const followups=await FollowUp.find().populate("lead","businessName city").sort({status:1,dueAt:1}).limit(500).lean();
    res.json({success:true,followups});
  }catch(e){next(e);}
});
router.post("/followups", async (req,res,next)=>{
  try{
    const data=z.object({title:z.string().min(3).max(180),leadId:z.string().optional().or(z.literal("")),dueAt:z.string().min(1),notes:z.string().max(2000).optional()}).parse(req.body);
    const dueAt=new Date(data.dueAt);
    if(Number.isNaN(dueAt.getTime()))return res.status(400).json({success:false,message:"Invalid follow-up date"});
    if(data.leadId && !await Lead.exists({_id:data.leadId}))return res.status(404).json({success:false,message:"Linked lead not found"});
    const followup=await FollowUp.create({title:data.title,lead:data.leadId||null,dueAt,notes:data.notes||""});
    await Activity.create({type:"followup",message:`Follow-up created: ${followup.title}`,lead:followup.lead,meta:followup.lead?{leadId:String(followup.lead)}:{}});
    res.status(201).json({success:true,followup});
  }catch(e){next(e);}
});
router.patch("/followups/:id", async (req,res,next)=>{
  try{
    const status=z.enum(["OPEN","DONE"]).parse(req.body.status);
    const followup=await FollowUp.findByIdAndUpdate(req.params.id,{status,completedAt:status==="DONE"?new Date():null},{new:true,runValidators:true});
    if(!followup)return res.status(404).json({success:false,message:"Follow-up not found"});
    res.json({success:true,followup});
  }catch(e){next(e);}
});

router.get("/activity", async (_req,res,next) => {try{res.json({success:true,activity:await Activity.find().sort({createdAt:-1}).limit(200)});}catch(e){next(e);}});
export default router;
