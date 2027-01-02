<div align="center">

<img src="docs/thuli-banner.png" alt="Thuli — Private Care, Cycle Companion & 2-Person Chat" width="100%" />

# Thuli · <span lang="ta">துளி</span>

### A private, ad-free cycle & care companion, secret chat, voice/video calls, and memory vault — built for **two people who love each other**.

*“Thuli” means **a single drop** in Tamil — small, gentle, quiet, and entirely yours.*

<br />

[![License: Personal Use](https://img.shields.io/badge/License-Non--Commercial_Personal_Use-B85D6E?style=flat-square)](LICENSE)
[![React 19](https://img.shields.io/badge/React-19-2B2420?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-4E6E5B?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-6E506B?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Firebase](https://img.shields.io/badge/Firebase-Auth_%26_Firestore-A8743E?style=flat-square&logo=firebase&logoColor=white)](https://firebase.google.com)
[![WebRTC](https://img.shields.io/badge/Calls-WebRTC_P2P-B85D6E?style=flat-square)](docs/ARCHITECTURE.md)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline_%26_Installable-4E6E5B?style=flat-square)](docs/USER_GUIDE.md)
[![PRs Welcome](https://img.shields.io/badge/PRs-Welcome-2B2420?style=flat-square)](CONTRIBUTING.md)

<br />

[**Why I Built This**](#-why-i-built-thuli) ·
[**Features**](#-everything-inside-thuli) ·
[**Make One for Your Partner**](#-make-one-for-your-own-partner-in-10-minutes) ·
[**Architecture**](#-how-it-works) ·
[**User Guide**](docs/USER_GUIDE.md) ·
[**Deploy Free**](docs/DEPLOYMENT.md)

</div>

---

## ♡ Why I Built Thuli

Most period and health apps sell deeply personal data to advertisers, drown calm moments in pop-ups, or ask you to log 20 things every single day.

I wanted something completely different for the person I love — a quiet, warm, magazine-calm little home on her phone that:

- **Works even if she only opens it once a month** (zero broken streaks, zero guilt).
- **Keeps her data locked strictly between two verified accounts** — no third-party ads, no external tracking, no public sign-ups.
- **Helps me show up better as a partner** — with a dedicated Partner Care dashboard, automatic Period Care-Kit Prep 5 days early, one-tap Care Signals & *“Order From Me”* care coupons, Partner Calm Voice for Relief Mode, and a privacy-safe Comfort Card.
- **Gives us our own private little corner of the internet** — real-time chat, voice notes, view-once photos, WebRTC voice & video calls, a 1.2s Hold-to-Send Heartbeat, Daily Love Jar, Open-When Time Capsules, Shared Bucket List, and a Memory Vault & countdown timeline.
- **Runs 100% free** on the Firebase Spark tier and Vercel hobby plan.

Because every couple deserves a space like this, **Thuli** is **free and source-available for personal use** — any boyfriend, girlfriend, husband, or wife can fork it, plug in their own names via environment variables, and gift a private copy to their partner. *(Commercial reuse or paid resale requires permission — see [License &amp; Connect](#-license--connect-with-the-creator).)*

---

## ✦ Everything Inside Thuli

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🔒 Strictly 2-Person Private Space</h3>
      <ul>
        <li>Locked by Firestore Security Rules to <strong>exactly 2 verified emails</strong> (owner + invited partner).</li>
        <li>Google Sign-In &amp; Email/Password auth with password reset and email verification.</li>
        <li>Discreet <strong>4-digit PIN lock</strong> (salted SHA-256 locally) with auto-lock when switching apps.</li>
        <li>Zero ads, zero analytics, zero third-party AI data sharing.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🌸 Calm Cycle &amp; Health Tracking</h3>
      <ul>
        <li><strong>Monthly Check-Up (4 calm steps):</strong> log start date, daily flow, peak pain, remedies, mood, sleep, stress, and triggers in ~3 minutes.</li>
        <li><strong>1-Tap Today Check-In:</strong> log <em>“Period started today”</em>, <code>+250 ml / +500 ml</code> hydration, Flow, Pain (<code>0–10</code>), Mood, Energy (<code>1–5</code>), and <strong>Medication Streaks</strong> directly on Today.</li>
        <li>Optional daily logs (BBT, LH strips, cervical mucus, cravings, skin, digestion) + <strong>5 Care Focus Modes</strong> (General, PCOS, Endo/Pain, BBT/Fertility, TTC).</li>
        <li>Color-coded calendar with predicted periods (<code>Est.</code>), fertile window (<code>F</code>), ovulation (<code>O</code>), high-pain markers (<code>P</code>), and <strong>BBT 3-over-6 Coverline</strong>.</li>
        <li><strong>Clinical OB/GYN Report:</strong> 3/6/12-month flags, BBT thermal-shift summary, pattern highlights, doctor questions, and clean print-to-PDF export.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>💬 Secret Chat, Voice Notes &amp; Calls</h3>
      <ul>
        <li>Real-time messaging with read double-checks, live typing indicator, reply-to quotes, and emoji reactions.</li>
        <li><strong>Voice notes</strong> (up to 35s) &amp; compressed <strong>photos</strong> including <strong>View-Once</strong> private photos.</li>
        <li>One-tap glowing <em>“Thinking of you”</em> pulse &amp; <strong>Hold-to-Send Heartbeat</strong> (1.2s tactile press-and-hold vibration + chime).</li>
        <li><strong>WebRTC Voice &amp; Video Calls</strong> with mute, camera toggle, flip front/back camera, ringing tones, caller ringback, Android vibration, and tap-to-open notifications.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🤍 Partner Care, Support Playbook &amp; Memory Vault</h3>
      <ul>
        <li><strong>Live Support Battery &amp; Flare-Up SOS Playbook:</strong> privacy-safe bandwidth dial (<code>Full</code>, <code>Steady</code>, <code>Low · Soft</code>, <code>Flare SOS</code>), daily <em>“Please skip today”</em> boundaries, and a customizable 3-step SOS plan pinned straight to Partner Care.</li>
        <li><strong>Personal Cycle Fingerprint &amp; After-Storm Debrief:</strong> learns her unique 1–4 day pre-period warning cues (beyond calendar math) and turns post-flare reflections into a ranked <strong>“What Always Works For Her”</strong> playbook.</li>
        <li><strong>Dedicated Partner Care View:</strong> direct Connect Bar, her live cycle snapshot &amp; 7-day comfort forecast, privacy-safe early rhythm heads-up, priority urgent alerts, redeemed <strong>Order From Me</strong> coupons, and automatic <strong>Period Care-Kit Prep</strong> 5 days early.</li>
        <li><strong>Love Jar, Relief Mode &amp; 3-Tab Memory Vault:</strong> calming 4-4-6 breathing + Partner Calm Voice, daily Love Jar cards, Open-When Time Capsules, Shared Bucket List, and phase-matched date spinner.</li>
      </ul>
    </td>
  </tr>
</table>

### More Thoughtful Details

| Feature | What It Does |
| :--- | :--- |
| **Bilingual (English ↔ தமிழ்)** | Instant in-app language toggle for warm English or Tamil labels and phase names (`ஓய்வு`, `எழுச்சி`, `மலர்ச்சி`, `அமைதி`). |
| **Installable Mobile App (PWA)** | Full-screen portrait standalone launch on Android &amp; iOS with custom app icons, offline app shell caching, and home-screen unread icon badge. |
| **Home-Friendly Wellness &amp; Remedy Match** | Phase-synced food (rasam, ragi malt, tender coconut, dates, chamomile/tulsi tea), movement, sleep, and skin tips plus instant home remedies matched to logged symptoms. |
| **Analytics, BBT Coverline &amp; Smart Discoveries** | Cycle length chart vs. 21–35 day clinical band, **BBT 3-over-6 coverline**, symptom-to-phase matrix, Pearson *r* lifestyle correlations, ranked remedy effectiveness, and 7-day comfort outlook. |
| **Own Your Data Forever** | One-click exports for Apple/Google Calendar (`.ics`), spreadsheets (`.csv`), and full JSON backup &amp; restore. |
| **Built-in 12-Section User Guide** | Printable quick-start manual + searchable 18-term plain-English glossary right inside the app. |
| **100% Free-Tier Friendly** | Compressed photos &amp; compact audio stored directly inside Firestore documents (zero paid Storage bucket required, zero CORS headaches). |

---

## 🛠 Make One for Your Own Partner in 10 Minutes

Want to gift a private version of **Thuli** to your girlfriend or wife? Everything runs on free tiers (**Firebase Spark** + **Vercel Hobby**).

### 1. Fork &amp; Install

```bash
git clone https://github.com/YOUR_USERNAME/thuli.git
cd thuli
npm install
```

### 2. Personalize via Environment Variables (No Code Editing!)

Copy `.env.example` to `.env.local` (locally) and add the same variables in **Vercel → Settings → Environment Variables**:

```env
VITE_SPACE_ID=thuli-your-unique-space
VITE_OWNER_EMAIL=you@example.com
# Optional fallback labels (leave blank to keep names strictly inside private Firestore after login):
VITE_OWNER_NAME=Partner
VITE_PARTNER_NAME=My Love
```

Pre-login screens, loading screens, and access-denied messages **never** show personal names publicly. In `firestore.rules` (only inside **your own** Firebase Console → Firestore → Rules), replace the two placeholders `owner@example.com` and `thuli-couple-space` with your own email and space ID. Full walkthrough in [`docs/SETUP.md`](docs/SETUP.md).

### 3. Connect Your Own Free Firebase Project

1. Paste your Firebase Web App config into `.env.local` (and **Vercel → Environment Variables**) using the `VITE_FIREBASE_*` keys in [`.env.example`](.env.example) — or copy `firebase-applet-config.example.json` to `firebase-applet-config.json` locally (gitignored automatically).
2. In **Firebase Console → Authentication**, enable **Google** and **Email/Password**.
3. Create a **Cloud Firestore** database and deploy `firestore.rules`.

### 4. Run Locally

```bash
npm run dev
```

### 5. Deploy Free on Vercel

Push your fork to GitHub, import it into [Vercel](https://vercel.com), deploy, and add your Vercel hostname to **Firebase Console → Authentication → Settings → Authorized domains**.

Optional: for rock-solid WebRTC calling across strict mobile carrier firewalls worldwide, add the three `VITE_TURN_*` variables from [`.env.example`](.env.example) (e.g., Metered.ca free tier). See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for the complete walkthrough.

---

## 🏗 How It Works

```mermaid
flowchart LR
  subgraph Devices["Two Devices (PWA · Android / iOS / Desktop)"]
    A["Partner A Browser / Home Screen App"]
    B["Partner B Browser / Home Screen App"]
  end

  subgraph Firebase["Firebase Free Tier (Spark)"]
    Auth["Firebase Auth<br/>(Google + Email/Password)"]
    DB["Cloud Firestore<br/>(Strict 2-Email Security Rules)"]
  end

  subgraph Calls["Direct Calling"]
    STUN["Free Google STUN<br/>(+ optional TURN Relay)"]
  end

  A <-->|Auth & Verified Token| Auth
  B <-->|Auth & Verified Token| Auth
  A <-->|Real-Time Sync:<br/>Cycles, Chat, Signals,<br/>Vault & WebRTC Signaling| DB
  B <-->|Real-Time Sync:<br/>Cycles, Chat, Signals,<br/>Vault & WebRTC Signaling| DB
  A <-.->|Encrypted Peer-to-Peer<br/>Audio / Video Stream| B
  A -.-> STUN
  B -.-> STUN
```

For full schema details, directory layout, WebRTC handshake sequence diagrams, offline Service Worker behavior, and Web Audio synthesis, read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## 🛡 Privacy &amp; Security by Design

- **Allow-listed access:** `firestore.rules` verifies `email_verified == true` and allows access **only** to the space owner UID and the single invited partner email — everyone else is denied at the database layer.
- **Immutable ownership &amp; schema validation:** Every document validates field types, size limits, and timestamps inside Firestore rules before a write is accepted.
- **Local-only PIN lock:** Your 4-digit passcode is stored strictly on the device as a salted SHA-256 hash — never sent to any server.
- **No external tracking:** No ads, no Google Analytics, no third-party telemetry, no external AI APIs reading health logs.
- **Important for public forks:** Never commit your personal `.env` files, service account keys, or private partner data. Read [`SECURITY.md`](SECURITY.md) before publishing a public fork.

---

## 📚 Documentation

| Document | Purpose |
| :--- | :--- |
| [`docs/USER_GUIDE.md`](docs/USER_GUIDE.md) | Complete 12-section partner handbook + 18-term plain-English glossary |
| [`docs/SETUP.md`](docs/SETUP.md) | Step-by-step local setup &amp; how to personalize Thuli for your partner |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Free deployment to Vercel + Firebase + optional TURN relay + mobile PWA install |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Tech stack, Firestore data model, WebRTC signaling flow, and offline sound/PWA design |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | How to propose features, report bugs, and submit pull requests |
| [`SECURITY.md`](SECURITY.md) | Responsible disclosure &amp; pre-publish privacy checklist |
| [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) | Community guidelines (Contributor Covenant) |

---

## 🗺 Roadmap

- [x] Strictly 2-person Firestore space with Google &amp; Email/Password auth (zero names exposed pre-login)
- [x] Once-a-month Check-Up, 1-tap Today quick check-in, Care Focus Modes &amp; OB/GYN print-to-PDF report
- [x] Real-time chat, voice notes, compressed photos, view-once photos &amp; WebRTC video/voice calls
- [x] Offline Web Audio ringtones, ringback tone, vibration, message/care chimes &amp; app icon badge
- [x] Dedicated Partner Care Dashboard, Care-Kit Prep, Love Studio, Date Night Spinner &amp; Partner Calm Voice
- [x] Personal Pre-Period Cycle Fingerprint, Live Support Battery &amp; Flare-Up SOS Playbook, and After-Storm “What Works” Debrief
- [x] Daily Love Jar, Order-From-Me Care Coupons, Hold-to-Send Heartbeat &amp; Guided Relief Mode
- [x] Private 3-Tab Memory Vault (Timeline, On This Day, Open-When Time Capsules &amp; Shared Bucket List)
- [x] BBT 3-over-6 thermal shift coverline, 7-day comfort outlook, medication streaks &amp; Smart Discoveries
- [x] English ↔ தமிழ் toggle, 4-digit PIN lock, installable offline PWA
- [ ] Optional **Firebase Cloud Messaging (FCM)** serverless push notifications to wake completely closed phones
- [ ] Optional **Capacitor** wrapper guide for building private Android `.apk` / iOS builds
- [ ] Customizable color palettes &amp; additional languages (Hindi, Malayalam, Telugu, Spanish)
- [ ] Partner-configurable cycle templates &amp; custom dedication editor inside the UI (zero code edits to fork!)

Have an idea that would make someone’s partner smile? Open a [feature request](.github/ISSUE_TEMPLATE/feature_request.md)!

---

## 📄 License &amp; Connect with the Creator

Distributed under the **[Thuli Personal-Use Source-Available License](LICENSE)**:
- **Free for couples &amp; individuals:** Fork, customize, and self-host for your own personal, non-commercial use with attribution.
- **Commercial rights retained:** Selling, monetizing, running paid hosting/SaaS plans, or white-labeling Thuli requires prior written permission from the maintainer.

**Want to build one for your girlfriend/partner and need a hand — or want a custom build/feature?**  
Open a thread in **GitHub Issues** or **Discussions** on this repository to connect directly with the creator!

---

<div align="center">

<p>
  <strong>Made with love for couples who care deeply · Thuli (<span lang="ta">துளி</span>)</strong><br />
  <sub>If Thuli inspires you to build something gentle for someone you love, consider giving this repo a ⭐</sub>
</p>

</div>
