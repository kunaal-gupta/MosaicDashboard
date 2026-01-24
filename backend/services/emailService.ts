import { ClientSecretCredential } from "@azure/identity";
import { Client } from "@microsoft/microsoft-graph-client";
import "isomorphic-fetch";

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
  });
}
