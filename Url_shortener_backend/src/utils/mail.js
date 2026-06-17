import Mailgen from "mailgen"
import nodemailer from "nodemailer"


const sendEmail = async (options)=>{
    const mailGenerator = new Mailgen({
        theme:'default',
        product:{
            name:"Url Shortener",
            link: process.env.APP_BASE_URL
        }
    })

    const emailHtml = mailGenerator.generate(options.mailgenContent)
    const emailTextual = mailGenerator.generatePlaintext(options.mailgenContent)

    const transporter = nodemailer.createTransport({
        host: process.env.MAILTRAP_SMTP_HOST,
        port: process.env.MAILTRAP_SMTP_PORT,
        auth:{
            user: process.env.MAILTRAP_SMTP_USER,
            pass: process.env.MAILTRAP_SMTP_PASS
        }
    })

    // const transporter = nodemailer.createTransport({
    //     service: 'gmail',
    //     auth:{
    //         user: process.env.EMAIL_USER,
    //         pass: process.env.EMAIL_PASS
    //     }
    // })

    const mail = {
        from : `"Url Shortener" <${process.env.EMAIL_USER}>`,
        to: options.email,
        subject:options.subject,
        text: emailTextual,
        html : emailHtml
    }

    try {
        await transporter.sendMail(mail)
    } catch (error) {
        console.error(error)
    }
}

const emailVerificationMailgenContent = (username,verficationUrl)=>{
    return {
        body:{
            name:username,
            intro: 'Welcome to our Application! We\'re very excited to have you on board.',
            action:{
                instructions: 'To verify you email, please click here:',
                button: {
                    color: '#22BC66', // Optional action button color
                    text: 'Confirm your email',
                    link: verficationUrl
                }
            },
            outro:'Need help, or have questions? Just reply to this email, we\'d love to help.'
        }
    }
}

const forgotPasswordMailgenContent = (username,passwordResetUrl)=>{
    return {
        body:{
            name:username,
            intro: 'We got a request to reset the password of your account.',
            action:{
                instructions: 'To reset password, click here:',
                button: {
                color: '#22BC66', // Optional action button color
                text: 'Reset Password',
                link: passwordResetUrl
                }
            },
            outro:'Need help, or have questions? Just reply to this email, we\'d love to help.'
        }
    }
}

export {sendEmail,
        emailVerificationMailgenContent,
        forgotPasswordMailgenContent
    }