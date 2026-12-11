import mongoose from "mongoose";
const schema = new mongoose.Schema({
  title:{type:String,required:true,trim:true,maxlength:180},
  lead:{type:mongoose.Schema.Types.ObjectId,ref:"Lead",default:null},
  dueAt:{type:Date,required:true,index:true},
  notes:{type:String,default:"",maxlength:2000},
  status:{type:String,enum:["OPEN","DONE"],default:"OPEN",index:true},
  completedAt:Date
},{timestamps:true});
schema.index({status:1,dueAt:1});
export default mongoose.model("FollowUp",schema);
