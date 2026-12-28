import { createTransport } from "@/app/lib/mailer";
import { clientIp, ipRateLimiter } from "@/app/lib/rateLimit";
import { EMAIL_RE, escapeHtml, jsonError, oneLine } from "@/app/lib/publicForm";

// A few requests per IP per window (the form emails the team)
const rateLimited = ipRateLimiter({ windowMs: 10 * 60 * 1000, max: 5 });

export async function POST(req) {
  try {
    if (rateLimited(clientIp(req))) return jsonError(429, "Too many requests. Please try again in a few minutes.");
    const body = await req.json().catch(() => null);
    const name = String(body?.name ?? "").trim().slice(0, 100);
    const email = String(body?.email ?? "").trim().slice(0, 200);

    if (!name || !email) {
      return Response.json(
        { success: false, message: "Name and email are required" },
        { status: 400 }
      );
    }
    if (!EMAIL_RE.test(email)) {
      return Response.json(
        { success: false, message: "Please enter a valid email" },
        { status: 400 }
      );
    }

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);

    const transporter = createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const mailOptions = {
      from: `"AfterRender Contact" <${process.env.EMAIL_USER}>`,
      to: process.env.RECEIVER_EMAIL || process.env.EMAIL_USER,
      replyTo: { name: oneLine(name), address: email },
      subject: `New quote request from ${oneLine(name)}`,
      text: `New quote request from the AfterRender website footer.\n\nName: ${name}\nEmail: ${email}`,
      html: `
        <p>New quote request from the AfterRender website footer.</p>
        <p><strong>Name:</strong> ${safeName}</p>
        <p><strong>Email:</strong> <a href="mailto:${safeEmail}">${safeEmail}</a></p>
      `,
    };

    await transporter.sendMail(mailOptions);

    return new Response(
      JSON.stringify({ success: true, message: "Email sent successfully" }),
      { status: 200 }
    );
  } catch (error) {
    console.error("Error sending email:", error);
    return new Response(
      JSON.stringify({ success: false, message: "Failed to send email" }),
      { status: 500 }
    );
  }
}
