# Priya Jain Portfolio — GitHub + Vercel Deployment

## Hosting arrangement

- **Vercel:** serves the existing portfolio (`/`) and separate admin page (`/admin`).
- **Firebase:** keeps Realtime Database, Firebase Authentication custom-token sign-in, App Check, and Cloud Functions. These backend functions are deployed to Firebase, not to Vercel.
- **GitHub:** stores the source code and connects to Vercel for automatic static-site deployments.

The original portfolio design and section layout are preserved. The admin page is separate; there is no new admin link in the public navigation.

## 1. Prepare Firebase before deploying the website

The two HTML files intentionally contain placeholders for the database URL and App Check site key. Fill both placeholders in both files:

- `public/index.html`
- `public/admin.html`

Replace:

```js
const DATABASE_URL = "REPLACE_WITH_REALTIME_DATABASE_URL";
const APP_CHECK_SITE_KEY = "REPLACE_WITH_RECAPTCHA_V3_SITE_KEY";
```

Use the exact Realtime Database URL from Firebase Console. Register the Firebase Web App with **App Check / reCAPTCHA v3** and use the matching public site key. Add the production Vercel domain (for example `your-project.vercel.app`) and any custom domain to the provider's allowed domains. Add `localhost` only for local development.

The Firebase web `apiKey`, project ID, app ID, Database URL, and reCAPTCHA site key are browser-side configuration, not admin credentials. In Firebase Console → Authentication → Settings → Authorized domains, add the production Vercel domain and any custom domain. Restrict the Firebase API key to the correct website origins in Google Cloud Console and keep App Check and the default-deny Database Rules enabled.

## 2. Configure and deploy the Firebase backend

Install Firebase CLI and sign in:

```bash
npm install -g firebase-tools
firebase login
```

This repository already has `.firebaserc` pointing to `priya-portfolio-7fa34`. Verify the selected project:

```bash
firebase use
```

Set the secrets. Firebase CLI will prompt for each value; **do not put secret values into source files**:

```bash
firebase functions:secrets:set ADMIN_USERNAME
firebase functions:secrets:set ADMIN_PASSWORD
firebase functions:secrets:set IPWHO_API_KEY
```

Use this admin username:

```text
priyajain
```

Set a **new, unique admin password** in the Firebase CLI prompt. Do not reuse a password already shared in chat or commit it to GitHub. `IPWHO_API_KEY` is the API key from your chosen IP geolocation provider.

At first deployment Firebase will prompt for `RTDB_DATABASE_URL` (a non-secret deployment parameter). Paste the exact Realtime Database URL from Firebase Console.

Install backend dependencies and deploy only the Firebase backend and database rules:

```bash
cd functions
npm install
cd ..
firebase deploy --only database,functions
```

Do **not** run `firebase deploy --only hosting` for this setup; Vercel serves the public website. Cloud Functions and Secret Manager require the Firebase Blaze plan / billing setup. Check current Firebase pricing before enabling production traffic.

## 3. Push this folder to GitHub

Create a new repository on GitHub. For the first deployment, a **private** repository is recommended. From this project folder run:

```bash
git init
git add .
git commit -m "Prepare portfolio for Vercel deployment"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Replace the remote URL with your actual GitHub repository URL. Never commit Firebase service-account JSON, `.env` files, IP geolocation secrets, or the admin password. `.gitignore` excludes common local secret files.

## 4. Import the GitHub repository into Vercel

1. Sign in to Vercel and choose **Add New → Project**.
2. Import the GitHub repository you just created.
3. Set **Root Directory** to `./` (the repository root).
4. Framework Preset: **Other**.
5. Build Command: leave empty / use the `vercel.json` setting (no build step is needed).
6. Output Directory: `public` (already configured in `vercel.json`).
7. Click **Deploy**.

After deployment:

- Public site: `https://YOUR-PROJECT.vercel.app/`
- Admin page: `https://YOUR-PROJECT.vercel.app/admin`

Vercel redeploys the static website when you push commits to the connected GitHub branch. Changes inside `functions/` still require a Firebase deployment command (`firebase deploy --only functions`); GitHub/Vercel does not automatically deploy Firebase Functions.

## 5. Final verification

- Confirm `public/index.html` and `public/admin.html` both have the real Database URL and App Check site key.
- Confirm both App Check allowed domains and Firebase Authentication authorized domains contain the deployed Vercel domain.
- Confirm Firebase Functions and Realtime Database rules deployed successfully.
- Open the site in a private/incognito browser, consent as required by your privacy notice, and check that a session appears in the dashboard.
- Submit a test contact form and verify it appears in the admin page.
- Sign in at `/admin` using the username above and the password stored in Secret Manager.
- Test that signing out or opening the database without admin authentication does not allow reading private visitor or enquiry records.

## Privacy and data handling

This project collects visitor IP addresses, IP-derived approximate location, browser user-agent, screen dimensions, section engagement time, contact-form details, and newsletter email addresses. Add a clear privacy notice and follow applicable consent, disclosure, retention, and deletion requirements before going live. IP geolocation is approximate and can be inaccurate for VPNs, proxies, cellular networks, and some ISPs. Set a data-retention policy rather than keeping personal data indefinitely.

## Troubleshooting

- **Admin login reports App Check failure:** check the reCAPTCHA v3 key and confirm the actual Vercel domain is registered with App Check.
- **Functions cannot find the database:** check the `RTDB_DATABASE_URL` deployment parameter and ensure it exactly matches Firebase Console.
- **Dashboard is empty / permission denied:** ensure `database.rules.json` was deployed and use the custom-token admin login; do not make the database public to fix permissions.
- **Analytics does not start:** verify the placeholders were replaced in both HTML files and check browser DevTools Console / Network.
- **Vercel build output not found:** Root Directory must be the repository root and Output Directory must be `public`.
