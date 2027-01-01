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
4. Copy `firebase-applet-config.example.json` to `firebase-applet-config.json` and paste your values:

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

## 4. Personalize Thuli for the Two of You

### A. Lock the Database to Your Own Email & Space ID

Pick a unique lowercase `SPACE_ID` (letters, numbers, hyphens only — e.g., `thuli-alex-maya`) and replace the owner email in **both** places:

1. **`src/lib/spaceService.ts`**
   - `SPACE_ID` → your custom space ID
   - `OWNER_EMAIL` → your verified email (lowercase)
2. **`firestore.rules`**
   - `isBootstrapOwnerEmail()` → your verified email (lowercase)
   - Both occurrences of the bootstrap space ID inside `match /spaces/{spaceId}` → your custom space ID

### B. Deploy Security Rules

Using the [Firebase CLI](https://firebase.google.com/docs/cli):

```bash
npm install -g firebase-tools
firebase login
firebase use your-firebase-project-id
firebase deploy --only firestore:rules
```

*(Alternatively, paste the contents of `firestore.rules` directly into **Firebase Console → Firestore Database → Rules** and click **Publish**.)*

### C. Customize Names, Titles & Dedication Notes

Search across the codebase for the original partner names and tailor them to your own story:

| File | What to Customize |
| :--- | :--- |
| `index.html` | Page `<title>`, description, and OpenGraph social share text |
| `vite.config.ts` | Installed PWA name, short name, description, and theme color |
| `src/lib/localStore.ts` | Default `displayName` |
| `src/components/SignInScreen.tsx` | Welcome tagline & sign-off note |
| `src/components/TodayView.tsx` | Phase-aware partner greeting notes |
| `src/components/ComfortCard.tsx` | Comfort card title & subtitle |
| `src/components/MonthlyCheckupModal.tsx` | Monthly check-up encouragement line |
| `src/components/MemoriesView.tsx` | Memory vault subtitle |
| `src/components/GuideView.tsx` | Dedication letter & footer sign-off |
| `src/App.tsx` | Sidebar tagline & default chat display names |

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
