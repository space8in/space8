const { Resend } = require('resend');
const nodemailer = require('nodemailer');

let resendClient = null;
let resendApiKeyCached = null;
let transporter = null;

const getResendClient = () => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return null;
  }
  if (!resendClient || resendApiKeyCached !== apiKey) {
    resendClient = new Resend(apiKey.trim());
    resendApiKeyCached = apiKey;
  }
  return resendClient;
};

const getTransporter = () => {
  if (transporter) return transporter;

  const host = process.env.EMAIL_HOST;
  const port = process.env.EMAIL_PORT;
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (host && user && pass) {
    transporter = nodemailer.createTransport({
      host,
      port: port ? parseInt(port, 10) : 587,
      secure: port === '465',
      auth: { user, pass }
    });
    return transporter;
  }

  return null;
};

const getEmailProviderStatus = () => {
  const hasResend = Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim());
  const hasSmtp = Boolean(process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS);
  return {
    configured: hasResend || hasSmtp,
    provider: hasResend ? 'resend' : hasSmtp ? 'smtp' : 'none',
    fromAddress: process.env.RESEND_FROM || process.env.EMAIL_FROM || 'Space8 <onboarding@resend.dev>'
  };
};

/**
 * Sends an email notification via Resend (primary) or SMTP fallback.
 * Returns { sent: boolean, provider?: string, messageId?: string, reason?: string, error?: string }
 */
const sendEmail = async ({ to, subject, html, text }) => {
  const resend = getResendClient();
  const fromAddress = process.env.RESEND_FROM || process.env.EMAIL_FROM || 'Space8 <onboarding@resend.dev>';

  if (resend) {
    try {
      const { data, error } = await resend.emails.send({
        from: fromAddress,
        to: Array.isArray(to) ? to : [to],
        subject,
        html,
        text: text || undefined
      });

      if (error) {
        console.error(`[Resend Error] Failed to send email to ${to}:`, error);
        return {
          sent: false,
          provider: 'resend',
          error: error.message || 'Resend email delivery failed.'
        };
      }

      console.log(`[Resend Sent] ID: ${data?.id} to ${to}`);
      return {
        sent: true,
        provider: 'resend',
        messageId: data?.id
      };
    } catch (error) {
      console.error(`[Resend Exception] Failed to send email to ${to}: ${error.message}`);
      return {
        sent: false,
        provider: 'resend',
        error: error.message
      };
    }
  }

  const mailer = getTransporter();
  if (mailer) {
    try {
      const info = await mailer.sendMail({
        from: fromAddress,
        to,
        subject,
        text: text || '',
        html
      });

      console.log(`[SMTP Email Sent] Message ID: ${info.messageId} to ${to}`);
      return { sent: true, provider: 'smtp', messageId: info.messageId };
    } catch (error) {
      console.error(`[SMTP Error] Failed to send email to ${to}: ${error.message}`);
      return { sent: false, provider: 'smtp', error: error.message };
    }
  }

  console.warn(`[Email Skipped] RESEND_API_KEY not configured. Intended recipient: ${to}, Subject: "${subject}"`);
  return {
    sent: false,
    provider: 'none',
    reason: 'RESEND_API_KEY is not configured in server/.env.'
  };
};

/**
 * Template: Email Verification OTP via Resend
 */
const sendOtpEmail = async ({ to, name, otp, expiresMinutes = 10 }) => {
  const subject = `${otp} is your Space8 verification code`;
  const text = `Hello ${name},\n\nYour Space8 email verification code is: ${otp}\n\nThis code expires in ${expiresMinutes} minutes. Do not share it with anyone.\n\n- Space8 Billiards & Lounge`;

  const html = `
    <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #180A10; color: #FFF7F2; padding: 32px; border-radius: 14px; border: 1px solid #59303F;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #D4AF70; font-size: 28px; margin: 0; letter-spacing: 3px;">SPACE8</h1>
        <p style="color: #C8B8BF; margin: 6px 0 0 0; font-size: 13px; letter-spacing: 1px;">AMERICAN BILLIARDS & LOUNGE</p>
      </div>

      <div style="background: #251018; border-radius: 10px; padding: 24px; border: 1px solid #59303F; text-align: center;">
        <h2 style="color: #FFF7F2; font-size: 19px; margin: 0 0 10px 0;">Verify Your Email Address</h2>
        <p style="color: #C8B8BF; font-size: 14px; line-height: 1.5; margin: 0 0 20px 0;">
          Hello <strong>${name}</strong>, please enter the 6-digit verification code below to activate your Space8 account:
        </p>

        <div style="display: inline-block; background: #180A10; border: 2px solid #D4AF70; border-radius: 10px; padding: 14px 28px; margin: 8px 0 20px 0;">
          <span style="font-family: 'Courier New', monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #D4AF70;">${otp}</span>
        </div>

        <p style="color: #C8B8BF; font-size: 12px; margin: 0;">
          This code will expire in <strong style="color: #FFF7F2;">${expiresMinutes} minutes</strong>.
        </p>
      </div>

      <p style="color: #8C7B83; font-size: 12px; text-align: center; margin-top: 22px; line-height: 1.5;">
        If you did not create a Space8 account, you can safely ignore this email. Never share this OTP with anyone.
      </p>
    </div>
  `;

  return await sendEmail({ to, subject, html, text });
};

/**
 * Template: Booking Confirmation
 */
const sendBookingConfirmationEmail = async (booking, gameName, resourceName) => {
  const subject = `Booking Confirmed: ${booking.bookingReference} — Space8`;
  const formattedStart = new Date(booking.startAt).toLocaleString('en-IN', {
    dateStyle: 'full',
    timeStyle: 'short'
  });

  const html = `
    <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #180A10; color: #FFF7F2; padding: 30px; border-radius: 12px; border: 1px solid #59303F;">
      <div style="text-align: center; margin-bottom: 25px;">
        <h1 style="color: #D4AF70; font-size: 26px; margin: 0; text-transform: uppercase; letter-spacing: 2px;">Space8</h1>
        <p style="color: #C8B8BF; margin: 5px 0 0 0; font-size: 14px;">Reservation Confirmation</p>
      </div>

      <div style="background: #251018; border-radius: 8px; padding: 20px; border: 1px solid #59303F; margin-bottom: 20px;">
        <h2 style="color: #FFF7F2; font-size: 18px; margin-top: 0;">Hello ${booking.customerName},</h2>
        <p style="color: #C8B8BF; line-height: 1.5;">Your reservation at Space8 has been successfully confirmed. Please review your session details below:</p>

        <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
          ${booking.orderId ? `
          <tr>
            <td style="padding: 8px 0; color: #C8B8BF; font-size: 14px;">Order ID:</td>
            <td style="padding: 8px 0; color: #D4AF70; font-weight: bold; font-size: 15px; text-align: right;">${booking.orderId}</td>
          </tr>` : ''}
          <tr>
            <td style="padding: 8px 0; color: #C8B8BF; font-size: 14px;">Booking Reference:</td>
            <td style="padding: 8px 0; color: #D4AF70; font-weight: bold; font-size: 15px; text-align: right;">${booking.bookingReference}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #C8B8BF; font-size: 14px;">Game & Table:</td>
            <td style="padding: 8px 0; color: #FFF7F2; font-weight: 600; text-align: right;">${gameName} (${resourceName})</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #C8B8BF; font-size: 14px;">Date & Start Time:</td>
            <td style="padding: 8px 0; color: #FFF7F2; font-weight: 600; text-align: right;">${formattedStart}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #C8B8BF; font-size: 14px;">Duration:</td>
            <td style="padding: 8px 0; color: #FFF7F2; text-align: right;">${booking.durationMinutes} minutes</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #C8B8BF; font-size: 14px;">Total Amount:</td>
            <td style="padding: 8px 0; color: #D4AF70; font-size: 18px; font-weight: bold; text-align: right;">₹${booking.totalAmount}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #C8B8BF; font-size: 14px;">Payment Policy:</td>
            <td style="padding: 8px 0; color: #FFF7F2; text-align: right; text-transform: uppercase;">${booking.paymentStatus === 'paid' ? 'PAID' : 'PAY AFTER PLAY'}</td>
          </tr>
        </table>
      </div>

      <div style="font-size: 13px; color: #C8B8BF; line-height: 1.5;">
        <p><strong>Lounge Address:</strong> Main Road, Areekode, Malappuram, Kerala 673639 (11°13'58.4"N 76°02'17.8"E)</p>
        <p><strong>Arrival Note:</strong> Please arrive 10 minutes prior to your scheduled start time. We hold reservations for up to 15 minutes past start time.</p>
      </div>

      <div style="text-align: center; margin-top: 30px; border-top: 1px solid #59303F; padding-top: 20px; font-size: 12px; color: #8C7B83;">
        &copy; 2026 Space8. All rights reserved.
      </div>
    </div>
  `;

  return await sendEmail({
    to: booking.customerEmail,
    subject,
    html
  });
};

/**
 * Template: Booking Cancellation
 */
const sendBookingCancellationEmail = async (booking, reason) => {
  const subject = `Booking Cancelled: ${booking.bookingReference} — Space8`;
  const html = `
    <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #180A10; color: #FFF7F2; padding: 30px; border-radius: 12px; border: 1px solid #59303F;">
      <h2 style="color: #D64545;">Booking Cancelled</h2>
      <p>Hello ${booking.customerName},</p>
      <p>Your reservation <strong>${booking.bookingReference}</strong> has been cancelled.</p>
      ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ''}
      ${
        booking.paymentStatus === 'refunded' && Number(booking.refundAmount) > 0
          ? `<p style="color: #D4AF70;"><strong>Refund Issued:</strong> ${booking.currency === 'INR' ? '₹' : booking.currency || '₹'}${booking.refundAmount} via ${(booking.refundMode || 'original method').toUpperCase()}${booking.refundReference ? ` (Ref: ${booking.refundReference})` : ''}</p>`
          : '<p>If you made an advance payment, refunds are processed according to our cancellation policy.</p>'
      }
    </div>
  `;
  return await sendEmail({
    to: booking.customerEmail,
    subject,
    html
  });
};

module.exports = {
  sendEmail,
  sendOtpEmail,
  getEmailProviderStatus,
  sendBookingConfirmationEmail,
  sendBookingCancellationEmail
};
