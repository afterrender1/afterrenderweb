export const sent = [];
export async function sendMail(mail) {
    sent.push(mail);
}
export const teamInbox = () => "team@example.test";
