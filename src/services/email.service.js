const nodemailer = require("nodemailer");
const { serviceHandler } = require("../utils/asyncHandler");
const { emailPass, emailUser, frontendUrl } = require("../config/appConfig");

// Create transporter (configure based on your email provider)
const createTransporter = () => {
  if (!emailUser || !emailPass) {
    throw new Error(
      "Email configuration is missing. Please check emailUser and emailPass in environment variables."
    );
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: emailUser,
      pass: emailPass,
    },
  });
};

// Send password reset email
exports.sendPasswordResetEmail = serviceHandler(async (email, resetToken) => {
  try {
    const transporter = createTransporter();

    const resetUrl = `${
      frontendUrl || "http://localhost:5173"
    }/reset-password?token=${resetToken}`;

    const mailOptions = {
      from: emailUser,
      to: email,
      subject: "Password Reset Request - HR Portal",
      html: `
    <div style="max-width: 600px; margin: 0 auto; padding: 0; font-family: Arial, sans-serif; background-color: #f9fafb;">
      <div style="background-color: white; border-radius: 8px; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1); overflow: hidden;">
        <div style="background-color: #9b87f5; padding: 20px; text-align: center;">
          <div style="display: inline-block; background-color: white; border-radius: 50%; width: 48px; height: 48px; line-height: 48px; text-align: center; margin-bottom: 16px;">
            <span style="font-weight: bold; color: #9b87f5; font-size: 20px;">H</span>
          </div>
          <h1 style="color: white; margin: 0; font-size: 24px; font-weight: 600;">HR Portal</h1>
        </div>
        
        <div style="padding: 32px;">
          <h2 style="color: #111827; font-size: 20px; font-weight: 600; margin-top: 0; margin-bottom: 24px;">Password Reset Request</h2>
          
          <p style="color: #4b5563; margin-bottom: 16px; line-height: 1.5;">Hello,</p>
          <p style="color: #4b5563; margin-bottom: 24px; line-height: 1.5;">You have requested to reset your password for your HR Portal account.</p>
          
          <div style="text-align: center; margin: 32px 0;">
            <a href="${resetUrl}" 
               style="background-color: #9b87f5; color: white; padding: 12px 24px; 
                      text-decoration: none; border-radius: 6px; display: inline-block;
                      font-weight: 500; font-size: 16px; transition: background-color 0.2s;">
              Reset Password
            </a>
          </div>
          
          <p style="color: #4b5563; margin-bottom: 8px; line-height: 1.5;">Or copy and paste this link in your browser:</p>
          <p style="word-break: break-all; color: #9b87f5; background-color: #f5f3ff; padding: 12px; border-radius: 4px; font-size: 14px; margin-bottom: 24px;">
            ${resetUrl}
          </p>
          
          <div style="background-color: #f3f4f6; padding: 16px; border-radius: 6px; margin-bottom: 24px;">
            <p style="color: #4b5563; margin: 0; font-size: 14px; text-align: center;">
              <strong style="color: #9b87f5;">This link will expire in 10 minutes.</strong>
            </p>
          </div>
          
          <p style="color: #4b5563; margin-bottom: 0; line-height: 1.5; font-size: 14px;">
            If you did not request this password reset, please ignore this email or contact support if you have questions.
          </p>
        </div>
        
        <div style="background-color: #f9fafb; padding: 16px; text-align: center; border-top: 1px solid #e5e7eb;">
          <p style="color: #9ca3af; font-size: 12px; margin: 0;">
            This is an automated email from HR Portal. Please do not reply to this email.
          </p>
        </div>
      </div>
    </div>
  `,
    };

    const result = await transporter.sendMail(mailOptions);

    return {
      success: true,
      statusCode: 200,
      message: "Password reset email sent successfully",
    };
  } catch (error) {
    console.error("Email sending error:", error);
    throw error; // Let serviceHandler catch this
  }
});
