import { body } from "express-validator";
import dns from "dns";
import { promisify } from "util";


const dnsLookup = promisify(dns.lookup);

export const urlValidator = () => [
    body("originalUrl")
        .trim()
        .notEmpty()
        .withMessage("Original URL is required")
        .isURL({ 
            require_protocol: true, 
            protocols: ['http', 'https'] 
        }) 
        .withMessage("Please provide a valid HTTP/HTTPS URL")
        .custom(async (value) => {
            try {
                // URL ko tod kar uske parts (hostname, path) nikal rahe hain
                const parsedUrl = new URL(value);
                if (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1') {
                    throw new Error("You cannot shorten the URL shortener's own link!");
                }

                await dnsLookup(parsedUrl.hostname);
                return true;

            } catch (error) {
                // Agar DNS lookup fail hua (domain nahi mila)
                if (error.code === 'ENOTFOUND') {
                    throw new Error("This website domain does not exist on the internet.");
                }
                throw new Error(error.message || "Invalid URL provided.");
            }
        })
];