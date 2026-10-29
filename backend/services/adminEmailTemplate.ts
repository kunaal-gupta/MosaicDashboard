import { buildBuildbaseEmailContent } from "./buildbaseEmailContent.js";
const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );

/** Browser-independent HTML with inline styles for email clients, matching OTP branding. */
export function buildAdminEmail({
  subject,
  body,
  hasAttachment = false,
  details,
}: {
  subject: string;
  body: string;
  hasAttachment?: boolean;
  details?: unknown;
}): string {
  const paragraphs = body
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map(
      (paragraph) =>
        `<p style="margin:0 0 18px;color:#334155;font-size:14px;line-height:1.8;overflow-wrap:anywhere;">${escapeHtml(paragraph).replace(/\r?\n/g, "<br>")}</p>`,
    )
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
  <body style="margin:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;"><tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:12px;">
        <tr><td style="padding:28px 32px 22px;border-bottom:1px solid #e5e7eb;"><p style="margin:0 0 10px;color:#047857;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">Radar · Admin notifications</p><h1 style="margin:0;color:#0f172a;font-size:22px;font-weight:700;line-height:1.4;">${escapeHtml(subject)}</h1></td></tr>
        <tr><td style="padding:28px 32px 14px;">${buildBuildbaseEmailContent(details) || paragraphs}${hasAttachment ? '<p style="margin:8px 0 18px;padding:14px 16px;border:1px solid #d1fae5;border-radius:8px;background-color:#ecfdf5;color:#065f46;font-size:13px;line-height:1.6;"><strong>Detailed report attached</strong><br>The JSON attachment includes the complete recorded details for this report.</p>' : ""}</td></tr>
        <tr><td style="padding:20px 32px;border-top:1px solid #e5e7eb;background-color:#f8fafc;"><p style="margin:0;color:#475569;font-size:12px;line-height:1.7;">Sent by Radar Real Estate.<br>This mailbox is not monitored. Manage notification recipients in Admin → Notifications &amp; Email.</p></td></tr>
      </table>
    </td></tr></table>
  </body></html>`;
}
