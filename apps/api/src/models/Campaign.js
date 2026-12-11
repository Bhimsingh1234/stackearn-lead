import mongoose from "mongoose";
const recipientSchema = new mongoose.Schema({
  lead: {type: mongoose.Schema.Types.ObjectId, ref:"Lead"},
  email: String, businessName: String,
  status: {type:String,enum:["PENDING","SENT","FAILED","SUPPRESSED"],default:"PENDING"},
  providerMessageId:String, sentAt:Date, error:String
},{_id:false});
const schema = new mongoose.Schema({
  name:{type:String,required:true,maxlength:140},
  channel:{type:String,enum:["EMAIL","WHATSAPP"],required:true},
  subject:{type:String,default:""},
  body:{type:String,required:true,maxlength:10000},
  status:{type:String,enum:["DRAFT","SENDING","COMPLETED","PARTIAL","BLOCKED"],default:"DRAFT",index:true},
  recipients:[recipientSchema],
  createdBy:{type:String,default:"dashboard"},
  startedAt:Date, completedAt:Date
},{timestamps:true});
export default mongoose.model("Campaign",schema);
