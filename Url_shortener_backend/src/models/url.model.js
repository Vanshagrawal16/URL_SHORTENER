import mongoose,{Schema} from "mongoose";
import { nanoid } from "nanoid";

const urlSchema = new Schema({
    shortId:{
        type:String,
        required:true,
        unique:true,
        index:true
    },
    redirectUrl:{
        type:String,
        required:true
    },
    visitHistory:[
        {
            timestamp : {type:Date}
        }
    ],
    owner: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required:true
        }
},{timestamps:true})

urlSchema.pre('validate',async function(){
    if(!this.shortId){
        this.shortId = await nanoid(8)
    }
})
urlSchema.methods.getAnalyticsData = function(){
    const clicksByDate = this.visitHistory.reduce((acc, visit) => {
        const day = visit.timestamp.toISOString().slice(0, 10);
        acc[day] = (acc[day] || 0) + 1;
        return acc;
    }, {});

    const clicksByHour = this.visitHistory.reduce((acc, visit) => {
        const hour = visit.timestamp.getHours();
        acc[hour] = (acc[hour] || 0) + 1;
        return acc;
    }, {});

    return {
        totalClicks:this.visitHistory.length,
        history:this.visitHistory,
        clicksByDate,
        clicksByHour,
        lastClickedAt:this.visitHistory.at(-1)?.timestamp || null,
        redirectUrl:this.redirectUrl,
        shortenedId:this.shortId,
        createdAt:this.createdAt
    }
}
const Url = mongoose.model("Url", urlSchema);
export {Url} 
