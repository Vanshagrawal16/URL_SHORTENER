import { ApiError } from "../utils/api-error.js";
import { ApiResponse} from "../utils/api-response.js";
import {asyncHandler} from "../utils/async-handler.js"
import {Url} from "../models/url.model.js";

const generateShortUrl = asyncHandler(async (req,res)=>{
    const {originalUrl} = req.body

    if(!originalUrl){
        throw new ApiError(400,"Original url is required")
    } 

    const createdUrl = await Url.create({
        redirectUrl: originalUrl,
        owner: req.user._id 
    });


    if(!createdUrl){
        throw new ApiError(500,"Something went wrong while generating the shortId")
    }

    return res.status(201).json(new ApiResponse(201,createdUrl,"Short Id generated Successfully"))
})

const handleRedirectUrl = asyncHandler(async (req,res)=>{
    const {shortId} = req.params
    if(!shortId){
        throw new ApiError(400,"ShortId is missing from the request")
    }
    const url = await Url.findOneAndUpdate(
        {shortId},
        {
            $push:{
                visitHistory:{
                    timestamp:new Date()
                },
            },
        },
        {new:true}
    );
    if(!url){
        throw new ApiError(404,"Short URL not found or has expired")
    }

    res.redirect(url.redirectUrl)
})

const getUrlAnalytics = asyncHandler(async (req,res)=>{
    const {shortId} = req.params
    if(!shortId){
        throw new ApiError(400,"ShortId is missing from the request")
    }
    const url = await Url.findOne({shortId})
    if(!url){
        throw new ApiError(404,"Short URL not found or has expired")
    }
    if(url.owner.toString()!==req.user._id.toString()){
        throw new ApiError(403, "You do not have permission to view analytics for this URL");
    }
    const analyticsData = url.getAnalyticsData()

    return res.status(200).json(new ApiResponse(200,analyticsData,"Analytics fetched successfully"))
})

const getAllUrls = asyncHandler(async (req,res)=>{
    const urls = await Url.find({owner:req.user._id})
        .select("shortId redirectUrl visitHistory createdAt updatedAt")
        .sort({ createdAt: -1 })
        .lean();

    if(!urls){
        throw new ApiError(404,"No URLs found for this user")
    }

    const formattedUrls = urls.map((url) => ({
        ...url,
        totalClicks: url.visitHistory?.length || 0,
        lastClickedAt: url.visitHistory?.at(-1)?.timestamp || null,
    }));

    return res
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    formattedUrls,
                    "All URLs fetched successfully"
                )
            )
})
export {generateShortUrl,
        handleRedirectUrl,
        getUrlAnalytics,
        getAllUrls
    }
