import { createTransport } from "@/app/lib/mailer";
import { clientIp, ipRateLimiter } from "@/app/lib/rateLimit";
import { EMAIL_RE, escapeHtml, field, htmlText, jsonError, list, oneLine } from "@/app/lib/publicForm";

// A few applications per IP per window (the form emails the team)
const rateLimited = ipRateLimiter({ windowMs: 10 * 60 * 1000, max: 5 });

export async function POST(req) {
    try {
        if (rateLimited(clientIp(req))) return jsonError(429, "Too many requests. Please try again in a few minutes.");
        const body = await req.json().catch(() => null);
        const name = field(body?.name, 100);
        const email = field(body?.email, 200);
        const phone = field(body?.phone, 40);
        const portfolio = field(body?.portfolio, 500);
        const about = field(body?.about, 5000);
        const roles = list(body?.roles);
        const frontendTech = list(body?.frontendTech);
        const backendTech = list(body?.backendTech);
        const software = list(body?.software);
        if (!name || !email) return jsonError(400, "Name and email are required.");
        if (!EMAIL_RE.test(email)) return jsonError(400, "Please enter a valid email.");

        // Create transporter
        const transporter = createTransport({
            service: "gmail",
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            },
        });

        // Prepare HTML content dynamically (every value escaped)
        const roleList = roles.join(", ") || "N/A";
        const frontendList = frontendTech.join(", ") || "N/A";
        const backendList = backendTech.join(", ") || "N/A";
        const softwareList = software.join(", ") || "N/A";

        const mailOptions = {
            from: `"AfterRender Applications" <${process.env.EMAIL_USER}>`,
            to: process.env.RECEIVER_EMAIL || process.env.EMAIL_USER,
            replyTo: { name: oneLine(name), address: email },
            subject: oneLine(`New Job Application - ${roleList}`).slice(0, 200),
            html: `
        <h2>New Application Submission</h2>
        <p><strong>Name:</strong> ${escapeHtml(name)}</p>
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
        <p><strong>Phone:</strong> ${escapeHtml(phone || "N/A")}</p>
        <p><strong>Portfolio:</strong> ${escapeHtml(portfolio || "N/A")}</p>
        <p><strong>Roles Applied For:</strong> ${escapeHtml(roleList)}</p>
        <p><strong>Frontend Skills:</strong> ${escapeHtml(frontendList)}</p>
        <p><strong>Backend Skills:</strong> ${escapeHtml(backendList)}</p>
        <p><strong>Video/Software Skills:</strong> ${escapeHtml(softwareList)}</p>
        <p><strong>About Applicant:</strong><br/>${htmlText(about)}</p>
      `,
        };

        await transporter.sendMail(mailOptions);

        return new Response(
            JSON.stringify({ success: true, message: "Application sent successfully!" }),
            { status: 200 }
        );
    } catch (error) {
        console.error("Error sending application email:", error);
        return new Response(
            JSON.stringify({ success: false, message: "Failed to send application" }),
            { status: 500 }
        );
    }
}
