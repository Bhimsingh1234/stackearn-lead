import mongoose from "mongoose";
const schema=new mongoose.Schema({type:String,message:String,meta:{type:mongoose.Schema.Types.Mixed,default:{}},lead:{type:mongoose.Schema.Types.ObjectId,ref:"Lead",index:true},actor:{type:mongoose.Schema.Types.ObjectId,ref:"User",default:null}},{timestamps:true});
export default mongoose.model("Activity",schema);
