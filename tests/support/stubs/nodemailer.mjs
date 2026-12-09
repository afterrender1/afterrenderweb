// nodemailer stand-in for /api/checkout's team notification
export const transport = { sent: [], fail: false };
const nodemailer = {
    createTransport: () => ({
        sendMail: async (mail) => {
            if (transport.fail) throw new Error("simulated SMTP failure");
            transport.sent.push(mail);
        },
    }),
};
export default nodemailer;
