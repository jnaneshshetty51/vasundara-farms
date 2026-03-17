/**
 * Email sending via Resend
 *
 * Usage:
 *   import { sendEmail, renderTemplate } from "@/lib/email";
 *   await sendEmail({ to: "guest@example.com", subject: "...", html: "..." });
 */

const RESEND_API_URL = "https://api.resend.com/emails";

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  from?: string;
  replyTo?: string;
}

export async function sendEmail(opts: SendEmailOptions): Promise<{ id: string } | null> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn("[email] RESEND_API_KEY not set — skipping email send");
    return null;
  }

  const from = opts.from ?? process.env.FROM_EMAIL ?? "noreply@resortcrm.app";

  const res = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: Array.isArray(opts.to) ? opts.to : [opts.to],
      subject: opts.subject,
      html: opts.html,
      ...(opts.replyTo && { reply_to: opts.replyTo }),
    }),
  });

  if (!res.ok) {
    const error = await res.text();
    console.error("[email] Resend API error:", res.status, error);
    return null;
  }

  return res.json() as Promise<{ id: string }>;
}

/**
 * Render an email template by replacing {{variable}} placeholders.
 */
export function renderTemplate(
  bodyHtml: string,
  variables: Record<string, string | number>
): string {
  let result = bodyHtml;
  for (const [key, value] of Object.entries(variables)) {
    result = result.replaceAll(`{{${key}}}`, String(value));
  }
  return result;
}

// ─── Pre-built email helpers ──────────────────────────────────────────────────

export async function sendBookingConfirmation(opts: {
  to: string;
  guestName: string;
  resortName: string;
  confirmationNo: string;
  checkInDate: string;
  checkOutDate: string;
  roomType: string;
  totalAmount: string;
}) {
  return sendEmail({
    to: opts.to,
    subject: `Your Reservation at ${opts.resortName} — Confirmed (${opts.confirmationNo})`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1e293b">
        <div style="background:#4f46e5;padding:24px;border-radius:8px 8px 0 0">
          <h1 style="color:white;margin:0;font-size:22px">Reservation Confirmed</h1>
        </div>
        <div style="background:#fff;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;padding:24px">
          <p>Dear ${opts.guestName},</p>
          <p>Your reservation at <strong>${opts.resortName}</strong> has been confirmed.</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0">
            <tr style="border-bottom:1px solid #f1f5f9">
              <td style="padding:8px 0;color:#64748b">Confirmation No</td>
              <td style="padding:8px 0;font-weight:600">${opts.confirmationNo}</td>
            </tr>
            <tr style="border-bottom:1px solid #f1f5f9">
              <td style="padding:8px 0;color:#64748b">Check-In</td>
              <td style="padding:8px 0">${opts.checkInDate}</td>
            </tr>
            <tr style="border-bottom:1px solid #f1f5f9">
              <td style="padding:8px 0;color:#64748b">Check-Out</td>
              <td style="padding:8px 0">${opts.checkOutDate}</td>
            </tr>
            <tr style="border-bottom:1px solid #f1f5f9">
              <td style="padding:8px 0;color:#64748b">Room Type</td>
              <td style="padding:8px 0">${opts.roomType}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#64748b">Total Amount</td>
              <td style="padding:8px 0;font-weight:700;color:#4f46e5">${opts.totalAmount}</td>
            </tr>
          </table>
          <p style="color:#64748b;font-size:14px">We look forward to welcoming you. For any queries, please reply to this email.</p>
        </div>
      </div>`,
  });
}

export async function sendPreArrivalEmail(opts: {
  to: string;
  guestName: string;
  resortName: string;
  checkInDate: string;
  checkInTime: string;
  confirmationNo: string;
}) {
  return sendEmail({
    to: opts.to,
    subject: `We're Looking Forward to Your Visit, ${opts.guestName}!`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1e293b">
        <div style="background:#10b981;padding:24px;border-radius:8px 8px 0 0">
          <h1 style="color:white;margin:0;font-size:22px">Your Stay is Coming Up</h1>
        </div>
        <div style="background:#fff;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;padding:24px">
          <p>Dear ${opts.guestName},</p>
          <p>We're excited to welcome you to <strong>${opts.resortName}</strong>!</p>
          <p><strong>Check-in:</strong> ${opts.checkInDate} at ${opts.checkInTime}</p>
          <p><strong>Confirmation No:</strong> ${opts.confirmationNo}</p>
          <p>Please carry a valid government-issued ID for check-in. We'll have everything ready for your arrival.</p>
        </div>
      </div>`,
  });
}

export async function sendCheckoutReceipt(opts: {
  to: string;
  guestName: string;
  resortName: string;
  confirmationNo: string;
  checkOutDate: string;
  totalAmount: string;
  invoiceUrl?: string;
}) {
  return sendEmail({
    to: opts.to,
    subject: `Thank You for Staying at ${opts.resortName} — Receipt`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1e293b">
        <div style="background:#0ea5e9;padding:24px;border-radius:8px 8px 0 0">
          <h1 style="color:white;margin:0;font-size:22px">Thank You for Your Stay</h1>
        </div>
        <div style="background:#fff;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;padding:24px">
          <p>Dear ${opts.guestName},</p>
          <p>Thank you for choosing <strong>${opts.resortName}</strong>. We hope you had a wonderful stay.</p>
          <p><strong>Confirmation No:</strong> ${opts.confirmationNo}</p>
          <p><strong>Check-Out:</strong> ${opts.checkOutDate}</p>
          <p><strong>Total Charged:</strong> ${opts.totalAmount}</p>
          ${opts.invoiceUrl ? `<p><a href="${opts.invoiceUrl}" style="color:#4f46e5">View Invoice (PDF)</a></p>` : ""}
          <p style="color:#64748b;font-size:14px">We'd love to host you again. See you next time!</p>
        </div>
      </div>`,
  });
}

export async function sendCancellationEmail(opts: {
  to: string;
  guestName: string;
  resortName: string;
  confirmationNo: string;
  refundAmount?: string;
}) {
  return sendEmail({
    to: opts.to,
    subject: `Reservation Cancellation — ${opts.confirmationNo}`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1e293b">
        <div style="background:#ef4444;padding:24px;border-radius:8px 8px 0 0">
          <h1 style="color:white;margin:0;font-size:22px">Reservation Cancelled</h1>
        </div>
        <div style="background:#fff;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;padding:24px">
          <p>Dear ${opts.guestName},</p>
          <p>Your reservation <strong>${opts.confirmationNo}</strong> at <strong>${opts.resortName}</strong> has been cancelled.</p>
          ${opts.refundAmount ? `<p><strong>Refund:</strong> ${opts.refundAmount} will be processed within 5–7 business days.</p>` : ""}
          <p>If you did not request this cancellation, please contact us immediately.</p>
        </div>
      </div>`,
  });
}

export async function sendAbandonedBookingEmail(opts: {
  to: string;
  guestName: string;
  resortName: string;
  roomTypeName: string;
  checkInDate: string;
  checkOutDate: string;
  total: string;
  resumeUrl: string;
}) {
  return sendEmail({
    to: opts.to,
    subject: `You left something behind — Complete your booking at ${opts.resortName}`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1e293b">
        <div style="background:#f59e0b;padding:24px;border-radius:8px 8px 0 0">
          <h1 style="color:white;margin:0;font-size:22px">Your Room is Waiting</h1>
        </div>
        <div style="background:#fff;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;padding:24px">
          <p>Hi ${opts.guestName},</p>
          <p>It looks like you started a booking at <strong>${opts.resortName}</strong> but didn't complete it.</p>
          <div style="background:#fef9ec;border:1px solid #fde68a;border-radius:8px;padding:16px;margin:16px 0">
            <p style="margin:0 0 8px;font-weight:600">Your Reserved Details:</p>
            <p style="margin:4px 0;color:#64748b">Room: ${opts.roomTypeName}</p>
            <p style="margin:4px 0;color:#64748b">Check-in: ${opts.checkInDate}</p>
            <p style="margin:4px 0;color:#64748b">Check-out: ${opts.checkOutDate}</p>
            <p style="margin:4px 0;font-weight:600;color:#4f46e5">Total: ${opts.total}</p>
          </div>
          <p>Rooms are filling up fast — complete your booking before it expires.</p>
          <a href="${opts.resumeUrl}"
            style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 28px;border-radius:8px;font-weight:600;text-decoration:none;margin:8px 0">
            Complete Booking →
          </a>
          <p style="color:#94a3b8;font-size:12px;margin-top:24px">
            If you no longer wish to book, simply ignore this email. This offer expires in 24 hours.
          </p>
        </div>
      </div>`,
  });
}

export async function sendNightAuditSummary(opts: {
  to: string;
  resortName: string;
  businessDate: string;
  roomChargesPosted: number;
  totalRevenue: number;
  occupancyRate: number;
  adr: number;
  noShows: number;
}) {
  return sendEmail({
    to: opts.to,
    subject: `Night Audit Report — ${opts.resortName} — ${opts.businessDate}`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1e293b">
        <div style="background:#4f46e5;padding:24px;border-radius:8px 8px 0 0">
          <h1 style="color:white;margin:0;font-size:22px">Night Audit Summary</h1>
          <p style="color:#c7d2fe;margin:4px 0 0">${opts.businessDate}</p>
        </div>
        <div style="background:#fff;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;padding:24px">
          <table style="width:100%;border-collapse:collapse">
            <tr style="border-bottom:1px solid #f1f5f9">
              <td style="padding:10px 0;color:#64748b">Property</td>
              <td style="padding:10px 0;font-weight:600">${opts.resortName}</td>
            </tr>
            <tr style="border-bottom:1px solid #f1f5f9">
              <td style="padding:10px 0;color:#64748b">Room Charges Posted</td>
              <td style="padding:10px 0">${opts.roomChargesPosted}</td>
            </tr>
            <tr style="border-bottom:1px solid #f1f5f9">
              <td style="padding:10px 0;color:#64748b">Total Revenue</td>
              <td style="padding:10px 0;font-weight:700;color:#10b981">₹${opts.totalRevenue.toLocaleString()}</td>
            </tr>
            <tr style="border-bottom:1px solid #f1f5f9">
              <td style="padding:10px 0;color:#64748b">Occupancy Rate</td>
              <td style="padding:10px 0">${opts.occupancyRate.toFixed(1)}%</td>
            </tr>
            <tr style="border-bottom:1px solid #f1f5f9">
              <td style="padding:10px 0;color:#64748b">Average Daily Rate</td>
              <td style="padding:10px 0">₹${opts.adr.toLocaleString()}</td>
            </tr>
            <tr>
              <td style="padding:10px 0;color:#64748b">No-Shows</td>
              <td style="padding:10px 0">${opts.noShows}</td>
            </tr>
          </table>
        </div>
      </div>`,
  });
}
