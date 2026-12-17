import "dotenv/config";
import { google } from "googleapis";
import readline from "node:readline/promises";
const redirect = "http://localhost:53682/oauth2callback";
const auth = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  redirect,
);
const url = auth.generateAuthUrl({
  access_type: "offline",
  prompt: "consent",
  scope: ["https://www.googleapis.com/auth/drive.file"],
});
console.log("Open in your browser as the storage owner:\n" + url);
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});
const raw = await rl.question(
  "Paste the full redirected localhost URL (even if page fails): ",
);
rl.close();
const code = new URL(raw).searchParams.get("code");
if (!code) throw Error("No authorization code");
const { tokens } = await auth.getToken(code);
auth.setCredentials(tokens);
const drive = google.drive({ version: "v3", auth });
const folder = await drive.files.create({
  requestBody: {
    name: "Memory Gallery",
    mimeType: "application/vnd.google-apps.folder",
  },
  fields: "id",
});
console.log(
  "Copy privately into server/.env:\nGOOGLE_DRIVE_REFRESH_TOKEN=" +
    tokens.refresh_token +
    "\nGOOGLE_DRIVE_FOLDER_ID=" +
    folder.data.id,
);
