import { ApiResponse } from "../utils/api-response.js"
import { ApiError } from "../utils/api-error.js"
import { asyncHandler } from "../utils/async-handler.js"
import User from "../models/user.model.js"
import { emailVerificationMailgenContent,forgotPasswordMailgenContent,sendEmail} from "../utils/mail.js"
import crypto from "crypto"
import jwt from "jsonwebtoken"

const getFrontendUrl = () => process.env.CLIENT_URL || process.env.FRONTEND_URL || "http://localhost:5174"

const getCookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax"
})

const generateAccessandRefreshToken = async (userId)=>{
    try {
        const user = await User.findById(userId)
        const accessToken = user.generateAccessToken()
        const refreshToken = user.generateRefreshToken()
        user.refreshToken = refreshToken
        await user.save({validateBeforeSave:false})
        return {accessToken,refreshToken}
    } catch (error) {
        console.error("Token Generation Error:", error); 
        throw new ApiError(500, "Internal server error while generating tokens");
    }
}

const registerUser = asyncHandler(async (req,res)=>{
    const {username,email,password,fullName} = req.body

    const existerUser = await User.findOne({
        $or: [{username:username},{email:email}]
    })
    if(existerUser){
        throw new ApiError(500,"User already exists")
    }

    const user = await User.create({
        username,
        email,
        password,
        fullName,
        isEmailVerified:process.env.SKIP_EMAIL_VERIFICATION === "true"
    })
    if (user.isEmailVerified) {
        const createdUser = await User.findById(user._id).select("-password -refreshToken -emailVerificationToken -emailVerificationExpiry -forgotPasswordToken -forgotPasswordTokenExpiry")
        return res
            .status(201)
            .json(
                new ApiResponse(201,{user:createdUser},"User has been registered successfully")
            )
    }

    const {unhashedToken,hashedToken,tokenExpiry} = user.generateTemporaryToken()
    user.emailVerificationToken = hashedToken
    user.emailVerificationExpiry = tokenExpiry
    await user.save({validateBeforeSave:false})

    const options = {
        email:user.email,
        subject:"Verify your Email",
       mailgenContent: emailVerificationMailgenContent(user.username, `${getFrontendUrl()}/verify-email/${unhashedToken}`)
    }
    await sendEmail(options)

    const createdUser = await User.findById(user._id).select("-password -refreshToken -emailVerificationToken -emailVerificationExpiry -forgotPasswordToken -forgotPasswordTokenExpiry")
    if(!createdUser){
        throw new ApiError(500,"Something went wrong while registering a user!!")
    }

    return res
            .status(201)
            .json(
                new ApiResponse(200,{user:createdUser},"User has been registered successfully and verification email has been sent on your email")
            )
})

const loginUser = asyncHandler(async (req,res)=>{
    const {username,email,password} = req.body
    if(!username && !email) {
        throw new ApiError(400, "Username or email is required");
    }

    const user = await User.findOne({
        $or: [{username:username},{email:email}]
    })
    if (!user) {
        throw new ApiError(404, "User does not exist");
    }

    const isPasswordValid = await user.isPasswordCorrect(password)
    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid user credentials");
    }


    if(!user.isEmailVerified) {
        throw new ApiError(401, "Please verify your email first to login");
    }


    const {accessToken,refreshToken} = await generateAccessandRefreshToken(user._id)
    
    const loggedInUser = await User.findById(user._id).select("-password -refreshToken -emailVerificationToken -emailVerificationExpiry -forgotPasswordToken -forgotPasswordTokenExpiry")

    const options = getCookieOptions();

    return res
            .status(200)
            .cookie("refreshToken",refreshToken,options)
            .cookie("accessToken",accessToken,options)
            .json(
                new ApiResponse(
                    200,
                    {
                        user:loggedInUser,
                        refreshToken,
                        accessToken
                    },
                    "User logged in successfully"
                )
            )

})

const verifyEmail = asyncHandler(async (req,res)=>{
    const {verificationToken} = req.params
    if(!verificationToken){
        throw new ApiError(400, "Email verification token is missing");
    }
    const hashedToken = crypto
                         .createHash('sha256')
                         .update(verificationToken)
                         .digest('hex')
    const user = await User.findOne({
         emailVerificationToken:hashedToken,
         emailVerificationExpiry: { $gt: Date.now() }
    })
    if(!user){
        throw new ApiError(400, "Token is invalid or has expired");
    }
    user.isEmailVerified = true

    //cleanup(token kaa kaam ho chuka h unko db se hata do ab)
    user.emailVerificationToken = undefined
    user.emailVerificationExpiry = undefined

    await user.save({ validateBeforeSave: false });

    return res
            .status(200)
            .json(new ApiResponse(200,"Email verified Successfully"))

})

const logOutUser = asyncHandler(async (req,res)=>{
   await User.findByIdAndUpdate(
    req.user._id,
    {
        $unset:{
            refreshToken:1
        }
    },
    {
        new:true
    }
   );
   const options = getCookieOptions()

   return res
            .status(200)
            .clearCookie("accessToken",options)
            .clearCookie("refreshToken",options)
            .json(new ApiResponse(200,{},"User logged out successfully"))
})

const getCurrentUser = asyncHandler(async (req,res)=>{
    return res
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    req.user,
                    "Current User details fetched successfully"
                )
            )
})

const resendEmailVerification = asyncHandler(async (req,res)=>{
    const {email} = req.body

    if (!email) {
        throw new ApiError(400, "Email is required");
    }

    const user = await User.findOne({email})

    if(!user){
        throw new ApiError(404, "User does not exist with this email");
    }

    if(user.isEmailVerified){
        throw new ApiError(409, "Email is already verified. You can login directly.");
    }

    // generating new temporary tokens
    const {unhashedToken,hashedToken,tokenExpiry} = user.generateTemporaryToken()
    user.emailVerificationToken = hashedToken
    user.emailVerificationExpiry = tokenExpiry
    await user.save({validateBeforeSave:false})

    const options = {
        email:user.email,
        subject:"Resend : Verify your Email",
        mailgenContent: emailVerificationMailgenContent(user.username, `${getFrontendUrl()}/verify-email/${unhashedToken}`)
    }

    sendEmail(options)

    return res
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    {},
                    "Verification email has been resent to your email ID"
                )
            );
})

const forgotPasswordRequest = asyncHandler(async (req,res)=>{
    const {email} = req.body
    const user = await User.findOne({email})
    if(!user){
        throw new ApiError(404,"User does not exist",[])
    }
    if(!user.isEmailVerified){
        throw new ApiError(400,"Please verify your email first before resetting the password.")
    }

    const {unhashedToken,hashedToken,tokenExpiry} = user.generateTemporaryToken()
    user.forgotPasswordToken = hashedToken
    user.forgotPasswordTokenExpiry = tokenExpiry
    await user.save({validateBeforeSave:false})
    await sendEmail({
        email:user.email,
        subject:"Password reset",
        mailgenContent:forgotPasswordMailgenContent(user.fullName,`${process.env.FORGOT_PASSWORD_REDIRECT_URL}/${unhashedToken}`)
    })

    return res
            .status(200)
            .json(
            new ApiResponse(
                200,
                {},
                "Password reset mail has been sent on your email id"
            )
        )
})

const resetForgotPassword = asyncHandler(async (req,res)=>{
    // we are extracting the verificationToken from the url (this is unhashedToken for forgotPassword) and also we have a forgotPasswordToken(hashed) present in mongodb 
    const {resetToken} = req.params
    const {newPassword} = req.body

    if(!resetToken){
        throw new ApiError(400,"Forgot Password token is missing")
    }

    const hashedToken = crypto
                            .createHash('sha256')
                            .update(resetToken)
                            .digest('hex')

    const user = await User.findOne({
        forgotPasswordToken:hashedToken,
        forgotPasswordTokenExpiry:{$gt:Date.now()}
    })

    if(!user){
        throw new ApiError(400, "Token is invalid or has expired")
    }

    user.forgotPasswordToken = undefined
    user.forgotPasswordTokenExpiry = undefined
    user.password = newPassword
    await user.save({validateBeforeSave:false})
    return res
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    {},
                    "Password reset successfully"
                )
            )
})

const refreshAccessToken = asyncHandler(async (req,res)=>{
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken
    if(!incomingRefreshToken){
        throw new ApiError(401,"Unauthorized access")
    }
    try {
         const decodedToken = jwt.verify(incomingRefreshToken,process.env.REFRESH_TOKEN_SECRET)
         const user = await User.findById(decodedToken._id)
         if(!user){
            throw new ApiError(401,"Invalid Refresh Token")
         }
         if(incomingRefreshToken!==user?.refreshToken){
            throw new ApiError(401,"Refresh Token is expired")
         }
         const {accessToken,refreshToken:newRefreshToken} = await generateAccessandRefreshToken(user._id)
         user.refreshToken = newRefreshToken
         await user.save({validateBeforeSave:false})
         
         const options = getCookieOptions()

         return res
                .status(200)
                .cookie("accessToken",accessToken,options)
                .cookie("refreshToken",newRefreshToken,options)
                .json(
                    new ApiResponse(
                        200,
                        {accessToken,refreshToken:newRefreshToken},
                        "Access Token Refreshed"
                    )
                )

    } catch (error) {
        throw new ApiError(401,"Invalid refresh Token")
    }
})

const changeCurrentPassword = asyncHandler(async (req, res) => {
    const { oldPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id);

    const isPasswordCorrect = await user.isPasswordCorrect(oldPassword);

    if (!isPasswordCorrect) {
        throw new ApiError(400, "Invalid old password");
    }

    user.password = newPassword;
    
    await user.save({ validateBeforeSave: false });

    return res
        .status(200)
        .json(new ApiResponse(200, {}, "Password changed successfully"));
});

export {
    registerUser,
    loginUser,
    logOutUser,
    verifyEmail,
    resendEmailVerification,
    forgotPasswordRequest,
    resetForgotPassword,
    refreshAccessToken,
    changeCurrentPassword,
    getCurrentUser
}
