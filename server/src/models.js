import mongoose from 'mongoose'
const model=(name,fields)=>mongoose.model(name,new mongoose.Schema(fields,{timestamps:true}))
export const User=model('User',{email:{type:String,unique:true},hash:String})
export const Session=model('Session',{owner:String,csrf:String,expires:{type:Date,expires:0}})
export const Project=model('Project',{owner:{type:String,index:true},name:String,state:Object})
export const records=Object.fromEntries(['versions','decisions','jobs','experiments','artifacts'].map(key=>
  [key,model(key,{owner:String,project:{type:String,index:true},data:Object,file:String})]))
