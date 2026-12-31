// 琴行大亨 — public runtime config for Google login.
// The OAuth Web Client ID is public by design (it identifies the app to
// Google; it is not a secret). No client secret is used anywhere:
// cloud saves live in each player's own Google Drive appDataFolder,
// accessed with a short-lived token granted by the player in-browser.
// Set GOOGLE_CLIENT_ID in Vercel Project Settings -> Environment Variables.
export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || null,
  });
}
