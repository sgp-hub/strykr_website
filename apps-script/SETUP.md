# Strykr AI campaign backend: setup (about 10 minutes)

`Code.gs` is the registration backend the website talks to. It saves every
registration to a Google Sheet, emails the registrant (sender name
**Strykr AI**), emails you, optionally texts you, and returns a real
`{ok:true}` / `{ok:false}` answer so the site never shows a false "registered".

> **Order matters.** Deploy this script and paste its URL into the site
> *before* publishing the new website code. In testing, the current live
> script's reply was not accepted by the new form code (the form showed
> "we could not save your registration"). The new form needs `{ok:true}` back.

## 1. Create the script (use the account that should own the Sheet and send the mail)

1. Go to <https://script.google.com> > **New project**. Name it `Strykr AI Leads`.
2. Replace the contents of `Code.gs` with `apps-script/Code.gs` from this repo.
3. Project Settings (gear) > tick **Show "appsscript.json" manifest file**, then
   replace its contents with `apps-script/appsscript.json`.
4. Run the function **`setup`** once (Run button) and approve the permissions.
   It creates the Google Sheet *Strykr AI - AI Prompt Engineering Campaign - Registrations*
   with tabs `Registrations`, `Chat events`, `Errors`, and remembers it in the `SHEET_ID` property.
   The Sheet link appears in the execution log.
   (To reuse an existing Sheet instead, set `SHEET_ID` to its ID first, then run `setup`.)

## 2. Script properties (Project Settings > Script properties)

| Property | Required | What it does |
|---|---|---|
| `OWNER_EMAIL` | recommended | Where "someone registered" emails go. Defaults to the account running the script. |
| `ZOOM_URL` | **yes, before launch** | Zoom join link put in the confirmation email. Without it the email says the link "will be emailed before the session", and you get a warning on every registration. |
| `REPLY_TO` | optional | Reply-to on the confirmation email. Defaults to `OWNER_EMAIL`. |
| `OWNER_PHONE` | for SMS | Your mobile number in `+1...` format. |
| `TWILIO_SID`, `TWILIO_TOKEN`, `TWILIO_FROM` | for SMS | Twilio credentials and your Twilio number. Without these, no texts are sent (the Sheet records "skipped"). |

Never put these values in `Code.gs` or in the website code.

## 3. Test before going live

- Run **`selfTest`** in the editor. It sends one registration through the whole
  pipeline to your own email only. Check: the row in the Sheet, the confirmation
  email arrives from "Strykr AI", and the owner email arrives.
- Delete the test row afterwards.

## 4. Deploy

1. **Deploy > New deployment > Web app**. Execute as: **Me**. Who has access: **Anyone**.
2. Copy the `/exec` URL.
3. Paste it into the site in four places (search for `script.google.com`):
   - `public/free-intro/index.html` > `leadEndpoint`
   - `public/connect.html`, `public/scan.html`, `public/qr.html` > `LEADS_ENDPOINT`
4. Opening the URL in a browser should show `{"ok":true,"service":"strykr-leads",...}`.
5. After editing `Code.gs` later: **Deploy > Manage deployments > edit > New version**
   (the URL stays the same).

## Limits to know

- Mail is sent from the Google account that owns the script, with the display
  name "Strykr AI". To send from an `@strykrai.com` address, deploy the script
  from a Google Workspace account on that domain. Consumer Gmail allows about
  100 script emails a day (Workspace about 1,500).
- Text messages need Twilio; US business texting also needs Twilio's A2P 10DLC registration.
- The paid-cohort flow records `Payment status = Pending`. Marking a row **Paid**
  automatically requires a Stripe webhook, which Apps Script cannot verify.
  Until then, update that column by hand (or ask for the small Vercel webhook function).

## Offline tests

`node apps-script/test/run.test.cjs` runs the backend logic against mock Google services.
