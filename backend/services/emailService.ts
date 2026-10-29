import { buildAdminEmail } from './adminEmailTemplate.js';
import { ClientSecretCredential } from "@azure/identity";
import { Client } from "@microsoft/microsoft-graph-client";
import "isomorphic-fetch";
import { pool } from '../db.js';

let graphClient: Client | null = null;

function getGraphClient() {
  if (graphClient) return graphClient;

  const {
    AZURE_TENANT_ID,
    AZURE_CLIENT_ID,
    AZURE_CLIENT_SECRET,
    EMAIL_FROM,
  } = process.env;


  if (!AZURE_TENANT_ID || !AZURE_CLIENT_ID || !AZURE_CLIENT_SECRET || !EMAIL_FROM) {
    throw new Error('❌ Missing Azure email environment variables');
  }

  const credential = new ClientSecretCredential(
    AZURE_TENANT_ID,
    AZURE_CLIENT_ID,
    AZURE_CLIENT_SECRET
  );

  graphClient = Client.initWithMiddleware({
    authProvider: {
      getAccessToken: async () => {
        const token = await credential.getToken(
          "https://graph.microsoft.com/.default"
        );
        return token.token;
      },
    },
  });

  return graphClient;
}

export async function sendOTPEmail(to: string, otp: string) {
  const client = getGraphClient();

  // ✅ DEV MODE: log instead of sending
  if (!client) {
    console.log(`📧 DEV OTP → ${to}: ${otp}`);
    return;
  }

  await client.api(`/users/${process.env.EMAIL_FROM}/sendMail`).post({
    message: {
      subject: "Your Radar Secure Login Code",
      importance: "high",
      internetMessageHeaders: [
        { name: "X-Priority", value: "1" },
        { name: "X-MSMail-Priority", value: "High" },
      ],
      body: {
        contentType: "HTML",
        content: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
                      background-color: #f8fafc;
                      padding: 32px;">
            
            <div style="max-width: 520px;
                        margin: 0 auto;
                        background-color: #ffffff;
                        border-radius: 12px;
                        padding: 32px;
                        border: 1px solid #e5e7eb;">
              
              <h2 style="margin: 0 0 16px 0;
                         color: #0f172a;
                         font-size: 20px;
                         font-weight: 700;">
                Secure Login Verification
              </h2>

              <p style="margin: 0 0 24px 0;
                        color: #334155;
                        font-size: 14px;
                        line-height: 1.6;">
                We received a request to sign in to your <strong>Radar</strong> account.
                Please use the one-time verification code below to continue.
              </p>

              <div style="text-align: center;
                          margin: 24px 0;">
                <div style="display: inline-block;
                            padding: 14px 24px;
                            font-size: 24px;
                            letter-spacing: 6px;
                            font-weight: 700;
                            color: #0f172a;
                            background-color: #f1f5f9;
                            border-radius: 10px;">
                  ${otp}
                </div>
              </div>

              <p style="margin: 24px 0 0 0;
                        color: #475569;
                        font-size: 13px;">
                This code will expire in <strong>10 minutes</strong> and can only be used once.
              </p>

              <p style="margin: 16px 0 0 0;
                        color: #475569;
                        font-size: 13px;">
                If you did not request this login, you can safely ignore this email.
              </p>

              <hr style="margin: 32px 0;
                         border: none;
                         border-top: 1px solid #e5e7eb;" />

              <p style="margin: 0;
                        color: #64748b;
                        font-size: 12px;">
                © ${new Date().getFullYear()} Radar Analytics. All rights reserved.
              </p>
            </div>
          </div>
        `,
      },
      toRecipients: [
        {
          emailAddress: {
            address: to,
          },
        },
      ],
    },
    // OTP mail does not need a copy in Sent Items. Avoiding that extra mailbox
    // write keeps the request as lightweight as possible.
    saveToSentItems: false,
  });
}

export async function sendClientInviteEmail({
  to,
  inviteLink,
  clientName,
  inviteAccessRole,
  inviterFullName,
  inviterEmail,
  agentName,
  permissions,
}: {
  to: string;
  inviteLink: string;
  clientName?: string | null;
  inviteAccessRole: 'Agent' | 'Builder/Client';
  inviterFullName?: string | null;
  inviterEmail?: string | null;
  agentName: string;
  permissions: {
    inventoryAccess: boolean;
    analyticsAccess: boolean;
    inventoryCommunities: string[];
    analyticsCommunities: string[];
  };
}) {
  const client = getGraphClient();

  const inventoryScope = permissions.inventoryAccess
    ? permissions.inventoryCommunities.length
      ? permissions.inventoryCommunities.join(', ')
      : 'All communities'
    : 'Not included';

  const analyticsScope = permissions.analyticsAccess
    ? permissions.analyticsCommunities.length
      ? permissions.analyticsCommunities.join(', ')
      : 'All communities'
    : 'Not included';

  await client.api(`/users/${process.env.EMAIL_FROM}/sendMail`).post({
    message: {
      subject: 'You have been invited to Radar',
      body: {
        contentType: 'HTML',
        content: `
          <div style="font-family: 'Segoe UI', sans-serif; background:#f8fafc; padding:32px;">
            <div style="max-width:560px; margin:0 auto; background:white; border:1px solid #e2e8f0; border-radius:14px; padding:28px;">
              <p style="margin:0 0 8px; color:#64748b; font-size:12px; letter-spacing:0.08em; text-transform:uppercase;">Radar Client Invite</p>
              <h2 style="margin:0 0 16px; color:#0f172a;">${clientName || 'Hello'}, you're invited</h2>
              <p style="color:#334155; font-size:14px; line-height:1.6;">
                <strong>${agentName}</strong> invited you to join Radar. Click the secure link below to complete your profile and access your portal.
              </p>

              <p style="color:#334155; font-size:13px; margin:8px 0 0;">
                <strong>Access role:</strong> ${inviteAccessRole}
              </p>

              ${inviterFullName || inviterEmail ? `
                <p style="color:#334155; font-size:13px; margin:6px 0 0;">
                  <strong>Inviter details:</strong> ${inviterFullName || '—'}${inviterEmail ? ` (${inviterEmail})` : ''}
                </p>
              ` : ''}

              <div style="margin:18px 0; padding:14px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; font-size:13px; color:#334155;">
                <p style="margin:0 0 8px;"><strong>Inventory access:</strong> ${inventoryScope}</p>
                <p style="margin:0;"><strong>Analytics access:</strong> ${analyticsScope}</p>
              </div>

              <a href="${inviteLink}" style="display:inline-block; margin:8px 0 16px; padding:12px 18px; border-radius:10px; background:#0f172a; color:white; text-decoration:none; font-weight:600;">
                Accept Invite
              </a>
            </div>
          </div>
        `,
      },
      toRecipients: [
        {
          emailAddress: {
            address: to,
          },
        },
      ],
    },
  });
}


export async function sendAccessRequestReceivedEmail({
  to,
  fullName,
}: {
  to: string;
  fullName: string;
}) {
  const client = getGraphClient();

  await client.api(`/users/${process.env.EMAIL_FROM}/sendMail`).post({
    message: {
      subject: 'Your Radar profile is awaiting approval',
      body: {
        contentType: 'HTML',
        content: `
          <div style="font-family:'Segoe UI',sans-serif;background:#f8fafc;padding:32px;">
            <div style="max-width:560px;margin:0 auto;background:white;border:1px solid #e2e8f0;border-radius:14px;padding:28px;">
              <p style="margin:0 0 8px;color:#64748b;font-size:12px;letter-spacing:.08em;text-transform:uppercase;">Radar Access Request</p>
              <h2 style="margin:0 0 16px;color:#0f172a;">Thanks, ${fullName}</h2>
              <p style="color:#334155;font-size:14px;line-height:1.6;">Your Radar profile has been created and is now awaiting approval from an administrator.</p>
              <p style="color:#334155;font-size:14px;line-height:1.6;">We will notify you after your access request has been reviewed.</p>
            </div>
          </div>
        `,
      },
      toRecipients: [{ emailAddress: { address: to } }],
    },
  });
}

export async function sendAccessRequestDecisionEmail({
  to,
  fullName,
  approved,
}: {
  to: string;
  fullName: string;
  approved: boolean;
}) {
  const client = getGraphClient();

  await client.api(`/users/${process.env.EMAIL_FROM}/sendMail`).post({
    message: {
      subject: approved ? 'Your Radar profile has been approved' : 'Your Radar access request was not approved',
      body: {
        contentType: 'HTML',
        content: `
          <div style="font-family:'Segoe UI',sans-serif;background:#f8fafc;padding:32px;">
            <div style="max-width:560px;margin:0 auto;background:white;border:1px solid #e2e8f0;border-radius:14px;padding:28px;">
              <p style="margin:0 0 8px;color:#64748b;font-size:12px;letter-spacing:.08em;text-transform:uppercase;">Radar Access Request</p>
              <h2 style="margin:0 0 16px;color:#0f172a;">Hello ${fullName}</h2>
              <p style="color:#334155;font-size:14px;line-height:1.6;">${approved ? 'Your Radar profile has been approved. You can now request a secure login code from the sign in page.' : 'Your Radar access request was reviewed and not approved at this time.'}</p>
            </div>
          </div>
        `,
      },
      toRecipients: [{ emailAddress: { address: to } }],
    },
  });
}

type InventoryInquiryEmailPayload = {
  fullName: string;
  email: string;
  phone: string;
  preferredContact: string;
  timeline: string;
  homeType: string;
  message: string;
  property: {
    address: string;
    community?: string;
    model?: string;
    listPrice?: number;
    buildingType?: string;
    propertyStyle?: string;
    beds?: string;
    baths?: string;
    size?: string;
    possession?: string;
  };
};

const escapeHtml = (value: unknown) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const inquiryDetailRow = (label: string, value: unknown) => `
  <tr>
    <td style="padding:8px 12px;color:#64748b;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;border-bottom:1px solid #e2e8f0;">${escapeHtml(label)}</td>
    <td style="padding:8px 12px;color:#0f172a;font-size:14px;border-bottom:1px solid #e2e8f0;">${escapeHtml(value || '—')}</td>
  </tr>
`;

const buildInventoryInquiryEmail = (payload: InventoryInquiryEmailPayload, variant: 'internal' | 'receipt') => {
  const propertySummary = [payload.property.community, payload.property.model].filter(Boolean).join(' • ');
  const price = payload.property.listPrice ? `$${Number(payload.property.listPrice).toLocaleString()}` : '—';
  const title = variant === 'internal' ? 'New Radar inventory inquiry' : 'We received your Radar inquiry';
  const intro = variant === 'internal'
    ? `${payload.fullName} submitted a property inquiry from Radar.`
    : `Thanks, ${payload.fullName}. Radar received your inquiry and our team will follow up shortly.`;

  return `
    <div style="font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:#f8fafc;padding:32px;">
      <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:18px;overflow:hidden;">
        <div style="background:linear-gradient(135deg,#0f172a,#1e3a8a);padding:26px 30px;color:white;">
          <p style="margin:0 0 8px;color:#2563eb;font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;">Radar Real Estate</p>
          <h1 style="margin:0;font-size:24px;line-height:1.2;">${escapeHtml(title)}</h1>
          <p style="margin:10px 0 0;color:#000000;font-size:14px;line-height:1.6;">${escapeHtml(intro)}</p>
        </div>
        <div style="padding:26px 30px;">
          <div style="border:1px solid #dbeafe;background:#eff6ff;border-radius:14px;padding:16px;margin-bottom:18px;">
            <p style="margin:0;color:#1e3a8a;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;">Property</p>
            <h2 style="margin:6px 0 4px;color:#0f172a;font-size:20px;">${escapeHtml(payload.property.address)}</h2>
            <p style="margin:0;color:#475569;font-size:14px;">${escapeHtml(propertySummary || 'Inventory property')} · ${escapeHtml(price)}</p>
          </div>
          <table role="presentation" style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;margin-bottom:18px;">
            ${inquiryDetailRow('Name', payload.fullName)}
            ${inquiryDetailRow('Email', payload.email)}
            ${inquiryDetailRow('Phone', payload.phone)}
            ${inquiryDetailRow('Preferred contact', payload.preferredContact)}
            ${inquiryDetailRow('Timeline', payload.timeline)}
            ${inquiryDetailRow('Home type', payload.homeType)}
            ${inquiryDetailRow('Beds / Baths', [payload.property.beds, payload.property.baths].filter(Boolean).join(' / '))}
            ${inquiryDetailRow('Size', payload.property.size ? `${payload.property.size} sqft` : '')}
            ${inquiryDetailRow('Possession', payload.property.possession)}
          </table>
          <div style="border:1px solid #e2e8f0;border-radius:14px;padding:16px;background:#fff;">
            <p style="margin:0 0 8px;color:#64748b;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;">Message</p>
            <p style="margin:0;color:#0f172a;font-size:14px;line-height:1.7;white-space:pre-wrap;">${escapeHtml(payload.message)}</p>
          </div>
          <p style="margin:18px 0 0;color:#64748b;font-size:12px;line-height:1.6;">${variant === 'internal' ? 'This inquiry was delivered by the Radar backend.' : 'You are receiving this confirmation because you submitted an inquiry through Radar.'}</p>
        </div>
      </div>
    </div>
  `;
};

export async function sendInventoryInquiryEmails(payload: InventoryInquiryEmailPayload) {
  const client = getGraphClient();
  const subject = `Radar Property Inquiry: ${payload.property.address}`;
  const replyTo = [{ emailAddress: { address: payload.email, name: payload.fullName } }];
  const settingsResult = await pool.query<{
    to_recipients: string[];
    cc_recipients: string[];
    bcc_recipients: string[];
  }>(`
    SELECT to_recipients, cc_recipients, bcc_recipients
    FROM public.inquiry_email_settings
    WHERE settings_id = 1
  `);
  const settings = settingsResult.rows[0] ?? {
    to_recipients: ['technology@radarre.com'],
    cc_recipients: [],
    bcc_recipients: [],
  };
  const asRecipients = (addresses: string[]) =>
    addresses.map(address => ({ emailAddress: { address } }));

  await client.api(`/users/${process.env.EMAIL_FROM}/sendMail`).post({
    message: {
      subject,
      body: { contentType: 'HTML', content: buildInventoryInquiryEmail(payload, 'internal') },
      toRecipients: asRecipients(settings.to_recipients),
      ccRecipients: asRecipients(settings.cc_recipients),
      bccRecipients: asRecipients(settings.bcc_recipients),
      replyTo,
    },
  });

  await client.api(`/users/${process.env.EMAIL_FROM}/sendMail`).post({
    message: {
      subject: `Radar received your inquiry for ${payload.property.address}`,
      body: { contentType: 'HTML', content: buildInventoryInquiryEmail(payload, 'receipt') },
      toRecipients: [{ emailAddress: { address: payload.email, name: payload.fullName } }],
    },
  });
}

export async function sendReportPdfEmail({
  to,
  fileName,
  pdfBase64,
  subject,
  message,
  senderName,
  senderEmail,
}: {
  to: string;
  fileName: string;
  pdfBase64: string;
  subject: string;
  message?: string;
  senderName?: string;
  senderEmail?: string;
}) {
  const client = getGraphClient();
  const escapeHtml = (value: string) => value.replace(/[<>&]/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[char] || char));
  const safeMessage = escapeHtml(message || 'Please find the requested Radar report attached.');
  const safeSenderName = senderName ? escapeHtml(senderName) : 'Radar user';
  const safeSenderEmail = senderEmail ? escapeHtml(senderEmail) : '';
  const senderLine = senderName || senderEmail ? `<p style="margin:16px 0 0;color:#475569;font-size:13px;">Shared by ${safeSenderName}${safeSenderEmail ? ` (${safeSenderEmail})` : ''}.</p>` : '';

  await client.api(`/users/${process.env.EMAIL_FROM}/sendMail`).post({
    message: {
      subject,
      body: {
        contentType: 'HTML',
        content: `
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:#f8fafc;padding:28px;">
            <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;">
              <h2 style="margin:0 0 12px;color:#0f172a;font-size:20px;">Radar Inventory Report</h2>
              <p style="margin:0;color:#334155;font-size:14px;line-height:1.6;">${safeMessage}</p>
              ${senderLine}
              <p style="margin:24px 0 0;color:#64748b;font-size:12px;">The PDF is attached to this email.</p>
            </div>
          </div>
        `,
      },
      toRecipients: [{ emailAddress: { address: to } }],
      ccRecipients: senderEmail && senderEmail.toLowerCase() !== to.toLowerCase()
        ? [{ emailAddress: { address: senderEmail, name: senderName || undefined } }]
        : [],
      replyTo: senderEmail ? [{ emailAddress: { address: senderEmail, name: senderName || undefined } }] : [],
      attachments: [
        {
          '@odata.type': '#microsoft.graph.fileAttachment',
          name: fileName,
          contentType: 'application/pdf',
          contentBytes: pdfBase64,
        },
      ],
    },
    saveToSentItems: true,
  });
}

export async function sendHotlistEmail({
  to,
  hotlistUrl,
  senderName,
  senderEmail,
  note,
}: {
  to: string;
  hotlistUrl: string;
  senderName?: string;
  senderEmail?: string;
  note?: string;
}) {
  const client = getGraphClient();
  const escape = (value: string) => value.replace(/[<>&"']/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[char] || char));
  const safeUrl = escape(hotlistUrl);
  const safeName = escape(senderName || 'Your Radar advisor');
  const noteBlock = note ? `<div style="margin:24px 0;padding:18px 20px;border:1px solid #a7f3d0;background:#ecfdf5;border-radius:12px;color:#334155;font-size:14px;line-height:1.7;"><p style="margin:0 0 6px;color:#047857;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;">A personal note from ${safeName}</p>${escape(note).replace(/\n/g, '<br>')}</div>` : '';
  const canCopySender = Boolean(senderEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail) && senderEmail.toLowerCase() !== to.toLowerCase());

  await client.api(`/users/${process.env.EMAIL_FROM}/sendMail`).post({
    message: {
      subject: `${senderName || 'Your Radar advisor'} shared a curated Radar hotlist with you`,
      body: {
        contentType: 'HTML',
        content: `
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:#f1f5f9;padding:40px 18px;color:#0f172a;">
            <div style="max-width:620px;margin:0 auto;background:#fff;border:1px solid #dbe4ee;border-radius:20px;overflow:hidden;box-shadow:0 16px 40px rgba(15,23,42,.09);">
              <div style="padding:34px;background:linear-gradient(135deg,#0f172a,#164e63);color:#fff;">
                <p style="margin:0 0 8px;color:#6ee7b7;font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;">Radar · Curated properties</p>
                <h1 style="margin:0;font-size:25px;line-height:1.25;">Your personalized property hotlist is ready</h1>
              </div>
              <div style="padding:32px 34px;">
                <p style="margin:0;color:#334155;font-size:15px;line-height:1.7;"><strong>${safeName}</strong> selected a collection of properties for you to review. Open the secure link to compare current availability, pricing, floor plans, and possession details.</p>
                ${noteBlock}
                <a href="${safeUrl}" style="display:inline-block;margin:24px 0 18px;padding:14px 22px;border-radius:12px;background:#059669;color:#fff;text-decoration:none;font-size:14px;font-weight:800;box-shadow:0 8px 18px rgba(5,150,105,.22);">View my curated hotlist &nbsp;→</a>
                <p style="margin:0;color:#64748b;font-size:12px;line-height:1.65;">This secure link always reflects the latest properties in your shared hotlist. Have a question? Reply to this email to reach ${safeName} directly.</p>
              </div>
              <div style="border-top:1px solid #e2e8f0;background:#f8fafc;padding:18px 34px;color:#94a3b8;font-size:11px;line-height:1.6;">Prepared for you with Radar · Current property details in one convenient place</div>
            </div>
          </div>`,
      },
      toRecipients: [{ emailAddress: { address: to } }],
      ccRecipients: canCopySender ? [{ emailAddress: { address: senderEmail!, name: senderName || undefined } }] : [],
      replyTo: canCopySender ? [{ emailAddress: { address: senderEmail!, name: senderName || undefined } }] : [],
    },
    saveToSentItems: true,
  });
}

/** Uses the configured no-reply mailbox; Graph must have send permission for it. */
export async function sendAdminNotification(message: import('./adminNotificationService.js').AdminMail) {
  const from = process.env.NOTIFICATION_EMAIL_FROM || process.env.EMAIL_FROM;
  if (!from) throw new Error('Configure NOTIFICATION_EMAIL_FROM for admin notifications.');
  const client = getGraphClient();
  await client.api(`/users/${encodeURIComponent(from)}/sendMail`).post({ message: {
    subject: message.subject,
    body: { contentType: 'HTML', content: buildAdminEmail({subject:message.subject,body:message.body,hasAttachment:!!message.details,details:message.details}) },
    toRecipients: [{ emailAddress: { address: message.to } }],
    ...(message.details ? { attachments: [{ '@odata.type': '#microsoft.graph.fileAttachment', name: message.subject.toLowerCase().includes('buildbase') ? 'radar-buildbase-report.json' : 'radar-admin-report.json', contentType: 'application/json', contentBytes: Buffer.from(JSON.stringify(message.details,null,2)).toString('base64') }] } : {})
  }, saveToSentItems: true });
}

export async function sendInquiryRoutingTest() {
  const settings=(await pool.query('SELECT to_recipients,cc_recipients,bcc_recipients FROM public.inquiry_email_settings WHERE settings_id=1')).rows[0];
  if (!settings?.to_recipients?.length) throw new Error('Save at least one To recipient first.');
  const from=process.env.NOTIFICATION_EMAIL_FROM || process.env.EMAIL_FROM;
  const recipients=(addresses:string[]=[])=>addresses.map(address=>({emailAddress:{address}}));
  await getGraphClient().api(`/users/${encodeURIComponent(from || '')}/sendMail`).post({message:{
    subject:'[TEST] Radar inquiry email delivery',body:{contentType:'HTML',content:buildAdminEmail({subject:'Inquiry email delivery test',body:'This is a manual test of saved inquiry To, CC and BCC routing.\n\nNo property inquiry was created and no customer confirmation was sent.'})},
    toRecipients:recipients(settings.to_recipients),ccRecipients:recipients(settings.cc_recipients),bccRecipients:recipients(settings.bcc_recipients)
  },saveToSentItems:true});
}
