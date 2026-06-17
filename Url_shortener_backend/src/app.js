import express from "express"
import cors from "cors"

const app = express()

app.set("trust proxy", 1)

//basic middleware configurations
app.use(express.json({limit:"16kb"}))
app.use(express.urlencoded({extended:true,limit:"16kb"}))
app.use(express.static("public"));

//cors configurations
app.use(cors({
    origin: process.env.CORS_ORIGIN?.split(',') || ["http://localhost:5173", "http://localhost:5174"],
    credentials:true,
    methods:["GET","POST","PUT","PATCH","DELETE","OPTIONS"],
    allowedHeaders:["Content-Type","Authorization"]
}))

import cookieParser from "cookie-parser"
app.use(cookieParser())

import urlRouter from "./routes/url.routes.js"
app.use("/api/v1/urls",urlRouter)

import userRouter from "./routes/user.routes.js"
app.use("/api/v1/users",userRouter)

app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "URL shortener API is healthy",
        uptime: process.uptime()
    })
})

import {ApiError} from "./utils/api-error.js"
app.use((err,req,res,next)=>{
    console.error("DEBUG ERROR:", err);
    if(err instanceof ApiError){
        return res.status(err.statusCode)
                  .json({
                    success: err.success,
                    message: err.message,
                    errors : err.errors
                  })
    }
    return res.status(500).json({
        success: false,
        message: "Internal Server Error",
    });
})
export default app
