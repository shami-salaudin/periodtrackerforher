# Setup & Personalization Guide

Build your own private instance of **Thuli** for you and your partner in about 10 minutes — completely free on Firebase Spark + Vercel Hobby.

---

## 1. Prerequisites

- **Node.js** 18+ (20+ recommended)
- **Git**
- A free [Firebase](https://firebase.google.com) account (Spark tier)
- A free [GitHub](https://github.com) & [Vercel](https://vercel.com) account (for free hosting)

---

## 2. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/thuli.git
cd thuli
npm install
```

---

## 3. Create Your Free Firebase Project

1. Open [Firebase Console](https://console.firebase.google.com) and click **Add project**.
2. Disable Google Analytics if you want zero third-party telemetry.
3. Inside your new project, register a **Web app** (`</>`) and copy its config.
4. Add those Firebase Web App values to `.env.local` (and **Vercel → Project Settings → Environment Variables**) using the `VITE_FIREBASE_*` keys in `.env.example`, **or** for local-only dev copy `firebase-applet-config.example.json` to `firebase-applet-config.json` (both are gitignored automatically so GitHub never flags your API key):

```json
{
  "projectId": "your-firebase-project-id",
  "appId": "1:000000000000:web:your-app-id",
  "apiKey": "your-firebase-web-api-key",
  "authDomain": "your-firebase-project-id.firebaseapp.com",
  "firestoreDatabaseId": "(default)",
  "storageBucket": "your-firebase-project-id.firebasestorage.app",
  "messagingSenderId": "000000000000"
}
```

5. **Enable Authentication:**
   - Go to **Authentication → Sign-in method**.
   - Enable **Google**.
   - Enable **Email/Password**.
   - *(Tip: keep **Email link / anonymous** disabled.)*
6. **Create Cloud Firestore:**
   - Go to **Build → Firestore Database → Create database** (choose a region near you).
   - Start in **Production mode**.

---

## 4. Personalize Thuli via Environment Variables (No Code Edits Needed)

### A. Set Your Private Couple Variables

Copy `.env.example` to `.env.local` for local dev (and add the exact same variables under **Vercel → Project Settings → Environment Variables** for production):

```env
VITE_SPACE_ID=thuli-alex-maya
VITE_OWNER_EMAIL=you@example.com
# Optional fallback labels (leave empty if you prefer names stored strictly in Firestore after login):
VITE_OWNER_NAME=Partner
VITE_PARTNER_NAME=My Love
```

Public sign-in, loading, and access-denied screens never expose couple names. Never commit `.env.local` to GitHub — it is already ignored by `.gitignore`.

### B. Update Your Own Firebase Security Rules

In `firestore.rules` (when publishing to **your own** Firebase Console → Firestore Database → Rules), replace the two placeholders with your exact values:

1. `owner@example.com` → your verified owner email (lowercase)
2. `thuli-couple-space` → your exact `VITE_SPACE_ID`

*(Keep placeholders inside a public GitHub fork so your personal email never appears online!)*

### C. Deploy Security Rules

Using the [Firebase CLI](https://firebase.google.com/docs/cli):

```bash
npm install -g firebase-tools
firebase login
firebase use your-firebase-project-id
firebase deploy --only firestore:rules
```

*(Alternatively, paste your edited rules directly into **Firebase Console → Firestore Database → Rules** and click **Publish**.)*

---

## 5. Run Locally

```bash
npm run dev
```

Open `http://localhost:3000`. Sign in with your **owner** email, then open **Profile → Private access (2 people only)** and add your partner’s email address. Anyone else who tries to sign in is automatically blocked by Firestore rules.

---

## 6. Available Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Vite dev server on port 3000 |
| `npm run lint` | Run TypeScript type check (`tsc --noEmit`) |
| `npm run build` | Build production bundle + PWA service worker into `dist/` |
| `npm run preview` | Preview the production build locally |
