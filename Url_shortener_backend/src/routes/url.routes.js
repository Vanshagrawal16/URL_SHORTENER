import Router from "express"

import { generateShortUrl,handleRedirectUrl,getUrlAnalytics,getAllUrls} from "../controllers/url.controller.js"
import { verifyJWT } from "../middlewares/auth.middleware.js"
import { validate } from "../middlewares/validator.middleware.js";
import { urlValidator } from "../validators/url.validator.js";

const router = Router()



router.get("/analytics/:shortId", verifyJWT,getUrlAnalytics);

router.route("/").post(verifyJWT,urlValidator(),validate,generateShortUrl).get(verifyJWT,getAllUrls)

router.get("/:shortId",handleRedirectUrl)

export default router
