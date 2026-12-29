# helmme extension (Chrome, MV3), local prototype

One button: **Save**. No collections, no tags, no questions. The system
files it later; that is the whole point.

## Load it

1. Make sure the app is running (`dev.cmd` in the repo root, or
   `docker compose up -d`).
2. Open `chrome://extensions`, turn on **Developer mode**.
3. **Load unpacked** → pick `apps/extension`.
4. Pin helmme to the toolbar. Click it on any page → **Save**.

Restricted pages (`chrome://`, the web store) cannot be saved, the
button says so instead of failing quietly.

## What it sends

`POST http://localhost:3001/api/v1/items` with the page URL, title, any
selected text, and `captured_from: "extension"`. Same validation,
canonicalization, and provenance as every other capture channel.

It goes through the web app, so a save lands in the account that is
signed in there. Not signed in means the saves on this computer.

No internet, or helmme isn't running? The save is kept in the browser and
sent when helmme answers again (it tries every minute, and when Chrome
starts). It works once you have saved something from this browser before,
because that is how the button knows whose saves they are. A waiting save
never goes to a different account.

To point it at another copy, change `HELMME` in `lib.js` and
`host_permissions` in `manifest.json`.
