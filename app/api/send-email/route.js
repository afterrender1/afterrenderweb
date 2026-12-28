import { createTransport } from "@/app/lib/mailer";
import { clientIp, ipRateLimiter } from "@/app/lib/rateLimit";
import { EMAIL_RE, escapeHtml, field, htmlText, jsonError, oneLine } from "@/app/lib/publicForm";

// A few messages per IP per window (the form emails the team)
const rateLimited = ipRateLimiter({ windowMs: 10 * 60 * 1000, max: 5 });

export async function POST(req) {
  try {
    if (rateLimited(clientIp(req))) return jsonError(429, "Too many requests. Please try again in a few minutes.");
    const body = await req.json().catch(() => null);
    const name = field(body?.name, 100);
    const email = field(body?.email, 200);
    const service = field(body?.service, 120);
    const message = field(body?.message, 5000);
    const phone = field(body?.phone, 40);
    const link = field(body?.link, 500);
    const businessName = field(body?.businessName, 150);
    const industry = field(body?.industry, 120);
    const packageInterest = field(body?.packageInterest, 120);
    if (!name || !email) return jsonError(400, "Name and email are required.");
    if (!EMAIL_RE.test(email)) return jsonError(400, "Please enter a valid email.");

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
      subject: oneLine(`New Contact Form Submission - ${service || packageInterest || "General Inquiry"}`).slice(0, 200),
      html: `
        <h2>New Inquiry from AfterRender Website</h2>
        <p><strong>Name:</strong> ${escapeHtml(name)}</p>
        ${businessName ? `<p><strong>Business Name:</strong> ${escapeHtml(businessName)}</p>` : ""}
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
        <p><strong>Phone:</strong> ${escapeHtml(phone || "N/A")}</p>
        ${industry ? `<p><strong>Industry:</strong> ${escapeHtml(industry)}</p>` : ""}
        ${service ? `<p><strong>Service:</strong> ${escapeHtml(service)}</p>` : ""}
        ${packageInterest ? `<p><strong>Package Interested In:</strong> ${escapeHtml(packageInterest)}</p>` : ""}
        <p><strong>Link:</strong> ${escapeHtml(link || "N/A")}</p>
        ${message ? `<p><strong>Message:</strong><br/>${htmlText(message)}</p>` : ""}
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
