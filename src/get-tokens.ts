import { v3 } from "node-hue-api";
import * as dotenv from "dotenv";
import * as readline from "readline";

dotenv.config();

const CLIENT_ID = process.env.HUE_CLIENT_ID;
const CLIENT_SECRET = process.env.HUE_CLIENT_SECRET;
const APP_ID = process.env.HUE_APP_ID || "philips-hue-mcp";

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error("Error: HUE_CLIENT_ID and HUE_CLIENT_SECRET must be set in your .env file.");
  process.exit(1);
}

const remoteBootstrap = v3.api.createRemote(CLIENT_ID, CLIENT_SECRET);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

async function main() {
  console.log("=== Philips Hue Remote Authentication Helper ===\n");

  const state = "hue_mcp_state_" + Date.now();
  let authUrl = remoteBootstrap.getAuthCodeUrl('node-hue-api-remote', APP_ID, state);
  
  // Fix for double slash issue in node-hue-api
  authUrl = authUrl.replace("api.meethue.com//v2", "api.meethue.com/v2");

  console.log("1. Go to the following URL in your browser and log in with your Philips Hue account:");
  console.log(`\n${authUrl}\n`);
  console.log("2. Grant access to the application.");
  console.log("3. You will be redirected to a callback URL containing a 'code' parameter.");
  console.log("   (e.g., https://your-callback-url/?code=YOUR_CODE&state=...)");
  console.log("4. Copy the value of the 'code' parameter and paste it below:\n");

  rl.question("Authorization Code > ", async (code) => {
    if (!code || code.trim() === "") {
      console.error("Error: Code cannot be empty.");
      rl.close();
      return;
    }

    console.log("\nExchanging code for tokens (using Basic Auth)... Please wait.");

    try {
      // Manual token exchange using Basic Auth, as node-hue-api seems to force Digest which fails
      const response = await fetch("https://api.meethue.com/v2/oauth2/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Authorization": "Basic " + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64")
        },
        body: new URLSearchParams({
          code: code.trim(),
          grant_type: "authorization_code"
        }).toString()
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP Error ${response.status}: ${errorText}`);
      }

      const data = await response.json();
      // Expected data: { access_token: string, refresh_token: string, expires_in: number, token_type: string, ... }

      console.log("\n=== SUCCESS! ===");
      console.log("Add the following lines to your .env file:\n");
      
      console.log(`HUE_ACCESS_TOKEN=${data.access_token}`);
      console.log(`HUE_REFRESH_TOKEN=${data.refresh_token}`);
      
      console.log("\n(You can also update HUE_CLIENT_ID and HUE_CLIENT_SECRET if needed, but you already have them.)");
      
      const now = Date.now();
      const expiresAt = new Date(now + (data.expires_in * 1000));
      console.log(`\nAccess Token Expires: ${expiresAt}`);
      console.log(`(Refresh token expiry is usually longer, but often not returned explicitly)`);

    } catch (error: any) {
      console.error("\nError exchanging code for tokens:");
      console.error(error.message || error);
    } finally {
      rl.close();
      process.exit(0);
    }
  });
}

main().catch(err => {
  console.error("Unexpected error:", err);
  rl.close();
});
