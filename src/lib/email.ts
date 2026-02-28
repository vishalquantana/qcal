import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM_EMAIL = "qcal <donotreply@iimbue.com>";

interface BookingEmailData {
  clientName: string;
  clientEmail: string;
  projectName: string;
  startTime: Date;
  endTime: Date;
  duration: number;
  timezone: string;
}

function formatDatetime(date: Date, timezone: string): string {
  return date.toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
    timeZoneName: "short",
  });
}

export async function sendBookingConfirmation(data: BookingEmailData) {
  try {
    await resend.emails.send({
      from: FROM_EMAIL,
      to: data.clientEmail,
      subject: `Booking Confirmed — ${data.projectName}`,
      html: `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto;">
          <h2 style="color: #18181b;">Booking Confirmed</h2>
          <p>Hi ${data.clientName},</p>
          <p>Your meeting with <strong>${data.projectName}</strong> has been confirmed.</p>
          <div style="background: #f4f4f5; padding: 16px; border-radius: 8px; margin: 16px 0;">
            <p style="margin: 4px 0;"><strong>When:</strong> ${formatDatetime(data.startTime, data.timezone)}</p>
            <p style="margin: 4px 0;"><strong>Duration:</strong> ${data.duration} minutes</p>
          </div>
          <p style="color: #71717a; font-size: 13px;">A calendar invite has been sent to your email.</p>
        </div>
      `,
    });
  } catch (err) {
    console.error("Failed to send booking confirmation:", err);
  }
}

export async function sendHostNotification(
  hostEmail: string,
  data: BookingEmailData,
) {
  try {
    await resend.emails.send({
      from: FROM_EMAIL,
      to: hostEmail,
      subject: `New Booking — ${data.clientName}`,
      html: `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto;">
          <h2 style="color: #18181b;">New Booking</h2>
          <p>You have a new booking on <strong>${data.projectName}</strong>.</p>
          <div style="background: #f4f4f5; padding: 16px; border-radius: 8px; margin: 16px 0;">
            <p style="margin: 4px 0;"><strong>Client:</strong> ${data.clientName} (${data.clientEmail})</p>
            <p style="margin: 4px 0;"><strong>When:</strong> ${formatDatetime(data.startTime, data.timezone)}</p>
            <p style="margin: 4px 0;"><strong>Duration:</strong> ${data.duration} minutes</p>
          </div>
        </div>
      `,
    });
  } catch (err) {
    console.error("Failed to send host notification:", err);
  }
}

export async function sendCancellationEmail(
  to: string,
  data: BookingEmailData & { isHost: boolean },
) {
  try {
    const subject = data.isHost
      ? `Booking Cancelled — ${data.clientName}`
      : `Booking Cancelled — ${data.projectName}`;

    await resend.emails.send({
      from: FROM_EMAIL,
      to,
      subject,
      html: `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto;">
          <h2 style="color: #18181b;">Booking Cancelled</h2>
          ${
            data.isHost
              ? `<p>The booking with <strong>${data.clientName}</strong> on ${data.projectName} has been cancelled.</p>`
              : `<p>Hi ${data.clientName}, your meeting with <strong>${data.projectName}</strong> has been cancelled.</p>`
          }
          <div style="background: #f4f4f5; padding: 16px; border-radius: 8px; margin: 16px 0;">
            <p style="margin: 4px 0;"><strong>Was scheduled:</strong> ${formatDatetime(data.startTime, data.timezone)}</p>
            <p style="margin: 4px 0;"><strong>Duration:</strong> ${data.duration} minutes</p>
          </div>
        </div>
      `,
    });
  } catch (err) {
    console.error("Failed to send cancellation email:", err);
  }
}

export async function sendInviteEmail(data: {
  to: string;
  projectName: string;
  inviterName: string;
  acceptUrl: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const result = await resend.emails.send({
      from: FROM_EMAIL,
      to: data.to,
      subject: `You're invited to ${data.projectName} on qcal`,
      html: `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto;">
          <h2 style="color: #18181b;">You're Invited</h2>
          <p><strong>${data.inviterName}</strong> has invited you to join <strong>${data.projectName}</strong> on qcal.</p>
          <div style="margin: 24px 0;">
            <a href="${data.acceptUrl}" style="background: #18181b; color: #fff; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 500;">Accept Invite</a>
          </div>
          <p style="color: #71717a; font-size: 13px;">If you don't have a qcal account, sign up with this email address first, then click the link above.</p>
        </div>
      `,
    });
    if (result.error) {
      console.error("Resend API error:", result.error);
      return { success: false, error: result.error.message };
    }
    return { success: true };
  } catch (err) {
    console.error("Failed to send invite email:", err);
    return { success: false, error: String(err) };
  }
}
