import 'dotenv/config';
import { ClientSecretCredential } from "@azure/identity";
import { Client } from "@microsoft/microsoft-graph-client";
import "isomorphic-fetch";

const credential = new ClientSecretCredential(
  process.env.AZURE_TENANT_ID,
  process.env.AZURE_CLIENT_ID,
  process.env.AZURE_CLIENT_SECRET
);

const graphClient = Client.initWithMiddleware({
  authProvider: {
    getAccessToken: async () => {
      const token = await credential.getToken("https://graph.microsoft.com/.default");
      return token.token;
    }
  }
});

export async function sendOTPEmail(to, otp) {
  await graphClient.api(`/users/${process.env.EMAIL_FROM}/sendMail`).post({
    message: {
      subject: "Your Login Code",
      body: {
        contentType: "HTML",
        content: `<p>Your login code:</p><h2>${otp}</h2>`
      },
      toRecipients: [
        { emailAddress: { address: to } }
      ]
    }
  });
}
