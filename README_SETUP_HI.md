# Priya Jain Portfolio — Firebase Analytics + Secure Admin

## Is bundle mein kya hai

- `public/index.html` — original portfolio. Existing colours, typography, sections, animations aur layout ko change nahi kiya. Firebase tracking aur form saving ka module add kiya hai.
- `public/admin.html` — alag admin login aur real-time analytics dashboard. Portfolio mein koi Admin link add nahi kiya; direct URL `/admin.html` hai.
- `functions/index.js` — server-side login, App Check validation, rate limits, IP/country lookup aur data writes.
- `database.rules.json` — Realtime Database ko default-deny rakhta hai; sirf admin custom claim ko private analytics/forms read karne deta hai.
- `firebase.json` / `functions/package.json` — Firebase deployment configuration.

## Firebase setup — ek baar karna hai

### 1) Realtime Database create karo

Firebase Console → **Build → Realtime Database → Create Database**. Region choose karke database create karo. Data tab par jo exact database URL milta hai use copy karo. URL ka format region ke hisaab se alag ho sakta hai, isliye default URL guess mat karna.

Dono files mein:

- `public/index.html`
- `public/admin.html`

ye line dhoondo:

```js
const DATABASE_URL = "REPLACE_WITH_REALTIME_DATABASE_URL";
```

Aur Firebase Console se copied exact URL paste karo.

### 2) App Check / reCAPTCHA v3 enable karo

Firebase Console → **App Check** → apna Web App register karo → **reCAPTCHA v3** provider choose karo. Apne actual website domain ko allowed domains mein add karo. Development ke liye `localhost` alag se add kar sakte ho.

Jo public **site key** mile, use dono HTML files mein yahan paste karo:

```js
const APP_CHECK_SITE_KEY = "REPLACE_WITH_RECAPTCHA_V3_SITE_KEY";
```

App Check enforcement Functions mein on hai. Site key register/paste kiye bina analytics writes aur admin login kaam nahi karenge — ye intentional fail-closed security hai.

### 3) IP geolocation API key lo

IP se country/state/city estimate karne ke liye IPWho ka API key chahiye. Account/API key create karo: https://www.ipwho.org/ . Is key ko website JavaScript mein kabhi paste nahi karna; next step mein Secret Manager mein save karna hai.

### 4) Firebase CLI se project link aur secrets set karo

Firebase CLI install/login karo, phir is folder mein terminal kholo:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
```

Project list se `priya-portfolio-7fa34` select karo.

Ab secrets set karo. Commands run karne ke baad CLI value puchega; value terminal prompt mein enter karna hai. Password ko kisi HTML/JS file mein mat likhna.

```bash
firebase functions:secrets:set ADMIN_USERNAME
firebase functions:secrets:set ADMIN_PASSWORD
firebase functions:secrets:set IPWHO_API_KEY
```

Values:

- `ADMIN_USERNAME`: `priyajain`
- `ADMIN_PASSWORD`: apna admin password enter karo. Tumne chat mein jo password diya hai woh source files mein nahi dala gaya. Chat mein share ho chuka password reuse karne ke bajay ek naya unique password set karna safer hai.
- `IPWHO_API_KEY`: IPWho account ka API key.

Functions deploy ke waqt `RTDB_DATABASE_URL` parameter puchega; wahan bhi Realtime Database ka wahi exact URL paste karna.

### 5) Functions dependencies install aur deploy karo

```bash
cd functions
npm install
cd ..
firebase deploy --only database,functions
```

Is setup mein website Vercel serve karta hai. `firebase deploy --only hosting` run mat karna; Firebase par sirf Realtime Database rules aur Cloud Functions deploy ho rahe hain.

Firebase Console mein Realtime Database rules deploy hone ke baad public client ke paas direct read/write access nahi hoga. Functions Admin SDK se hi visitor and form records write karega. Admin login successful hone par server `admin: true` custom claim wala Firebase token dega; rules isi claim aur fixed admin UID ko check karte hain.

**Billing note:** Is bundle ke Cloud Functions deployment/use aur Secret Manager ke liye Firebase **Blaze (pay-as-you-go)** plan aur linked billing account ki zaroorat hogi. Free quotas ho sakte hain, lekin usage se charges lag sakte hain. Deploy se pehle Firebase pricing/deployment screen check karna.

### 6) Admin open karo (Vercel)

Hosting deploy ke baad:

```text
https://YOUR-PROJECT.vercel.app/admin
```

Username `priyajain` aur Secret Manager mein set kiya password use karo. Admin page 20 minute inactivity ke baad auto sign-out karta hai. Portfolio mein admin navigation link nahi hai.

## Dashboard kya track karta hai

- Total visitors (per browser tab session) aur page views.
- IP address, IP-based estimated country/region/city, referrer, browser user-agent aur screen size.
- Portfolio sections mein visible time — hero, skills/services, about, projects, contact, etc. Yeh single-page portfolio hai, isliye dashboard individual website routes ke bajay sections ke hisaab se time dikhata hai.
- Visits by day, visitors by country, time by section, top active sections.
- Contact form messages aur newsletter email submissions.

Firebase Analytics (measurement ID `G-QG8HNGG3CW`) standard page-view aur custom section events bhi bhejta hai. Raw IP Firebase Analytics reports se nahi milta; yahan IP separate server-side Cloud Function se capture hota hai. Google Analytics khud IP addresses log/store nahi karta. <https://support.google.com/analytics/answer/6004245>

## Important privacy/security notes

1. IP address aur contact email personal data hain. Live karne se pehle portfolio par clear privacy notice add karo: analytics tracking, IP/country estimate, form data, purpose, retention period aur contact details explain karo. Data collection ke liye applicable privacy rules aur visitor consent requirements follow karo.
2. IP geolocation approximate hoti hai. VPN, proxy, mobile carrier ya ISP ke kaaran city/country galat aa sakta hai; exact ghar/address nahi milta.
3. Firebase web `apiKey` browser mein visible hoti hai by design; yeh admin password nahi hai. Firebase API key par website domain restrictions lagao, aur App Check + Database Rules ko enabled rakho.
4. `database.rules.json` ko `true` public access se replace mat karna. Analytics/form records sirf admin claim ke liye readable hain; public writes server Functions se hote hain.
5. Password ko website source, GitHub repo, screenshots ya `.env` mein mat daalna. Secret Manager use karo. Strong, unique password rakho; agar password kabhi share ho jaye to Secret Manager mein rotate karo.
6. Analytics event records aur visitor IPs Realtime Database mein stored rahenge jab tak tum retention/delete policy set nahi karte. Unnecessary long-term storage avoid karo.

## Original design preservation

Portfolio ka original CSS, page structure, animation code, fonts, colours aur existing content preserve kiya gaya hai. Sirf Firebase module aur dono forms ke submit handlers update kiye gaye hain, taaki forms database mein save hon. Admin UI separate page hai.
