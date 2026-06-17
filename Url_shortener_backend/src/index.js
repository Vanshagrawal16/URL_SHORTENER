import dotenv from "dotenv"
import app from "./app.js"
import connectDb from "./db/index.js"
dotenv.config({ 
    path : "./.env"
    }
)

const port = process.env.PORT || 3000

connectDb().
        then(()=>{
            app.listen(port,()=>{
                console.log(`Server is Running and Listening at port: ${port}`)
            })
        })
        .catch((err)=>{
                console.log("❌MongoDB Connection Error",err)
                process.exit(1);
        })

