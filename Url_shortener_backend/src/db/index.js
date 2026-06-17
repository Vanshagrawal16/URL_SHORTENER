import mongoose from "mongoose";

const connectDB = async ()=>{
    try{
        await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI)
        console.log("✅MongoDB Connected!! ")
    }
    catch(err){
        console.error("❌MongoDb Connection error",err)
        process.exit(1)
    }
}

export default connectDB
