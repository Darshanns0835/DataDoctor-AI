import mongoose from 'mongoose'
import {app} from './app.js'
const {JWT_SECRET,ML_SECRET,MONGO_URI,PORT=3001}=process.env
if(![JWT_SECRET,ML_SECRET].every(s=>s?.length>=32)||JWT_SECRET===ML_SECRET) throw Error('Run setup for independent keys')
await mongoose.connect(MONGO_URI||'mongodb://127.0.0.1:27017/datadoctor_ai',{dbName:'datadoctor_ai'})
app.listen(Number(PORT),'127.0.0.1',()=>console.log('API ready on',PORT))
