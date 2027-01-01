# Free Deployment Guide

Thuli is designed to run permanently on **free tiers** with zero recurring costs.

---

## 1. Deploy to Vercel (Recommended)

1. Push your fork to a GitHub repository.
2. Sign in to [Vercel](https://vercel.com) → **Add New → Project**.
3. Select your GitHub repository.
4. Keep the default Vite settings:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
5. Click **Deploy**.

Every future push to your main branch automatically rebuilds and redeploys your live site (and updates installed PWAs automatically!).

---

## 2. Authorize Your Domain in Firebase

After Vercel gives you a URL (e.g., `thuli.vercel.app`):

1. Open **Firebase Console → Authentication → Settings → Authorized domains**.
2. Click **Add domain**.
3. Paste your hostname **without** `https://` (e.g., `thuli.vercel.app`).

Without this step, Google Sign-In and Email/Password resets will fail on your live domain.

---

## 3. Configure Email/Password Verification & Reset Emails

1. Confirm **Email/Password** is enabled in **Firebase Console → Authentication → Sign-in method**.
2. *(Optional)* Customize the sender name and template inside **Firebase Console → Authentication → Templates** so verification and password reset emails look warm and familiar (e.g., “Thuli”).
3. Remind your partner to check **Spam / Junk / Promotions** if a reset or verification email doesn’t appear immediately.

---

## 4. Optional: Worldwide WebRTC TURN Relay (for Strict Mobile Networks)

Out of the box, Thuli uses **free Google STUN servers**, which work smoothly on most Wi-Fi and mobile data networks.

On strict carrier NATs or corporate/college Wi-Fi, peer-to-peer calls may fail to connect unless relayed through a TURN server. You can add a free TURN server (for example, [Metered.ca](https://www.metered.ca/tools/openrelay/) free tier or Twilio):

1. Open **Vercel → Project Settings → Environment Variables**.
2. Add the three optional variables documented in `.env.example`:
   - `VITE_TURN_URL` *(comma-separated `turn:` / `turns:` URLs)*
   - `VITE_TURN_USERNAME`
   - `VITE_TURN_CREDENTIAL`
3. Trigger a redeploy in Vercel.
4. Open **Profile → Phone alerts & calls** inside Thuli — it will automatically switch from *“Using free direct STUN calling”* to *“TURN relay active”*.

---

## 5. Install on Both Phones as a Native-Feel App (PWA)

### Android (Chrome)
1. Open your live Vercel URL in Chrome.
2. Tap **Install app** in Thuli’s sidebar or Profile (or Chrome menu `⋮` → **Install app / Add to Home screen**).

### iPhone / iPad (Safari)
1. Open your live Vercel URL in **Safari** (required by iOS).
2. Tap the **Share** icon → **Add to Home Screen** → **Add**.

### First-Time Sound & Alert Setup
On **both** phones:
1. Open **Profile → Phone alerts & calls**.
2. Tap **Enable message & call alerts** and allow notifications.
3. Tap **Test ring & alert** once so the mobile browser unlocks audio ringtones and vibration.

> **Important note on closed apps:** Web apps/PWAs ring immediately while open or running in the background. Waking a phone when the app is **completely swiped shut** requires server-side push notifications (e.g., Firebase Cloud Messaging + a small Vercel serverless endpoint) — listed on the [Roadmap](../README.md#-roadmap).

---

## 6. Custom Domain (Optional)

In **Vercel → Project Settings → Domains**, connect any personal domain, then add that hostname to **Firebase Console → Authentication → Settings → Authorized domains**.
