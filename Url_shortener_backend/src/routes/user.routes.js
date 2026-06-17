import {Router} from "express"
import { registerUser,verifyEmail,loginUser,logOutUser,resendEmailVerification,forgotPasswordRequest,resetForgotPassword,refreshAccessToken,changeCurrentPassword,getCurrentUser} from "../controllers/auth.controller.js"
import { validate } from "../middlewares/validator.middleware.js"
import { verifyJWT } from "../middlewares/auth.middleware.js"
import { userRegisterValidator,userLoginValidator,userResendVerificationValidator,forgotPasswordValidator,resetPasswordValidator,changePasswordValidator} from "../validators/index.js"

const router = Router()

//unsecured routes
router.route('/register').post(userRegisterValidator(),validate,registerUser)
router.route('/verify-email/:verificationToken').get(verifyEmail)
router.route('/login').post(userLoginValidator(),validate,loginUser)
router.route('/resend-verification').post(userResendVerificationValidator(),validate,resendEmailVerification)
router.route('/forgot-password').post(forgotPasswordValidator(),validate,forgotPasswordRequest)
router.route("/reset-password/:resetToken").post(resetPasswordValidator(),validate, resetForgotPassword)
router.route("/refresh-token").post(refreshAccessToken)

//secure routes
router.route('/logout').post(verifyJWT,logOutUser)
router.route('/change-password').post(verifyJWT,changePasswordValidator(),validate,changeCurrentPassword)
router.route('/current-user').get(verifyJWT,getCurrentUser)

export default router