import 'dotenv/config';
import { ClientSecretCredential } from "@azure/identity";
import { Client } from "@microsoft/microsoft-graph-client";
import "isomorphic-fetch";

const credential = new ClientSecretCredential(
  process.env.AZURE_TENANT_ID,
  process.env.AZURE_CLIENT_ID,
  process.env.AZURE_CLIENT_SECRET
);

const client = Client.initWithMiddleware({
  authProvider: {
    getAccessToken: async () => {
      const token = await credential.getToken("https://graph.microsoft.com/.default");
      return token.token;
    }
  }
});

async function sendTestEmail() {
  await client.api(`/users/${process.env.EMAIL_FROM}/sendMail`).post({
    message: {
      subject: "Graph Test Email",
      body: {
        contentType: "HTML",
        content: "<h2>✅ Microsoft Graph email works!</h2>"
      },
      toRecipients: [
        {
          emailAddress: { address: process.env.EMAIL_FROM }
        }
      ]
    }
  });

  console.log("✅ Graph email sent successfully");
}

sendTestEmail().catch(err => {
  console.error("❌ GRAPH FAILED");
  console.error(err);
});
