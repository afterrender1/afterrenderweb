import { createTransport } from "@/app/lib/mailer";

export async function POST(req) {
  try {
    const body = await req.json();
    const {
      name,
      email,
      service,
      message,
      phone,
      link,
      businessName,
      industry,
      packageInterest,
    } = body;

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
      subject: `New Contact Form Submission - ${service || packageInterest || "General Inquiry"}`,
      html: `
        <h2>New Inquiry from AfterRender Website</h2>
        <p><strong>Name:</strong> ${name}</p>
        ${businessName ? `<p><strong>Business Name:</strong> ${businessName}</p>` : ""}
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Phone:</strong> ${phone || "N/A"}</p>
        ${industry ? `<p><strong>Industry:</strong> ${industry}</p>` : ""}
        ${service ? `<p><strong>Service:</strong> ${service}</p>` : ""}
        ${packageInterest ? `<p><strong>Package Interested In:</strong> ${packageInterest}</p>` : ""}
        <p><strong>Link:</strong> ${link || "N/A"}</p>
        ${message ? `<p><strong>Message:</strong><br/>${message}</p>` : ""}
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
