# Architecture Overview

Thuli is a **zero-backend React + TypeScript SPA** backed directly by **Firebase Auth**, **Cloud Firestore** (strictly locked by security rules), **WebRTC** peer-to-peer media, **Web Audio API** offline sound synthesis, and a **Workbox-powered PWA** shell.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| UI &amp; State | React 19, TypeScript, functional components &amp; hooks |
| Styling | Tailwind CSS v4 (warm editorial palette: `#FAF6F1`, `#F9EBEF`, `#B85D6E`, `#4E6E5B`) |
| Charts &amp; Icons | Recharts, Lucide React |
| Dates | `date-fns` |
| Auth &amp; Sync | Firebase Authentication + Cloud Firestore (Spark free tier) |
| Calling | Native WebRTC (`RTCPeerConnection`) with STUN + optional TURN relay |
| Sound &amp; Alerts | Offline Web Audio API synthesis + Vibration API + Service Worker Notifications |
| PWA / Offline | `vite-plugin-pwa` (Workbox precaching + `notificationclick` handler) |
| Build &amp; Host | Vite 8 + Vercel Hobby (free tier) |

---

## Repository Structure

```text
├── public/
│   ├── icon.svg                    # Vector droplet logo
│   ├── pwa-192x192.png             # Android/PWA app icon
│   ├── pwa-512x512.png             # Splash / high-res icon
│   ├── pwa-maskable-512x512.png    # Adaptive Android icon
│   ├── apple-touch-icon.png        # iOS home-screen icon
│   └── sw-notifications.js         # Service Worker notificationclick routing
├── docs/
│   ├── index.html                  # GitHub Pages project showcase website
│   ├── thuli-banner.png            # GitHub README & Pages hero banner
│   ├── USER_GUIDE.md               # Partner-friendly handbook
│   ├── SETUP.md                    # Local setup & personalization guide
│   ├── DEPLOYMENT.md               # Vercel + Firebase + TURN guide
│   └── ARCHITECTURE.md             # This file
├── src/
│   ├── components/                 # Modular views, modals, overlays
│   │   ├── TodayView.tsx           # Phase overview, Love Jar, Coupons, Care Signals, Wellness
│   │   ├── PartnerCareView.tsx     # Dedicated Partner Care Dashboard & Love Studio
│   │   ├── HoldHeartbeatButton.tsx # 1.2s tactile press-and-hold heartbeat signal
│   │   ├── VoiceNoteRecorder.tsx   # Reusable <=345KB voice note recorder
│   │   ├── CalendarView.tsx        # Color-coded cycle calendar + .ics export
│   │   ├── MonthlyCheckupModal.tsx # 4-step once-a-month check-up wizard
│   │   ├── DailyLogSheet.tsx       # Optional per-day granular log
│   │   ├── AnalyticsView.tsx       # Cycle chart, BBT 3-over-6 coverline, correlations, remedies
│   │   ├── ReportView.tsx          # Print-to-PDF OB/GYN clinical report
│   │   ├── ChatView.tsx            # Real-time chat, voice notes, photos, view-once
│   │   ├── VideoCallOverlay.tsx    # WebRTC voice/video call UI + ringtones
│   │   ├── MemoriesView.tsx        # Timeline, Open-When capsules, Love Jar & Bucket List
│   │   ├── ComfortCard.tsx         # Privacy-safe partner comfort note card
│   │   ├── ReliefModeModal.tsx     # 4-4-6 breathing circle + partner calm voice + heat-pad timer
│   │   ├── PinLockScreen.tsx       # Local salted SHA-256 4-digit PIN gate
│   │   ├── ProfileView.tsx         # Access control, Care Focus Modes, language, PIN, alerts
│   │   ├── GuideView.tsx           # In-app 12-section guide + searchable glossary
│   │   └── SignInScreen.tsx        # Google + Email/Password + mobile reset flow
│   ├── hooks/
│   │   └── usePWAInstall.ts        # Install prompt detection (Android & iOS)
│   ├── lib/
│   │   ├── analytics.ts            # Weighted forecasting, 3-over-6 BBT coverline & Pearson r
│   │   ├── coupleFeatures.ts       # Open-When triggers, Love Jar, coupons, remedies, streaks
│   │   ├── chatService.ts          # Messages, typing presence, WebRTC signaling
│   │   ├── exports.ts              # .ics, .csv, and JSON backup/restore
│   │   ├── firebase.ts             # Firebase init + structured error helper
│   │   ├── i18n.ts                 # English ↔ தமிழ் dictionary
│   │   ├── mediaUtils.ts           # Client-side JPEG compression & audio MIME helper
│   │   ├── memoryService.ts        # Care signals, Memory Vault, countdowns
│   │   ├── notifications.ts        # Rich notifications, badge API, tag clearing
│   │   ├── soundEffects.ts         # Offline Web Audio ringtones, chimes & heartbeat pulse
│   │   ├── spaceService.ts         # 2-person Firestore space + safe upsert helpers
│   │   └── wellnessGuide.ts        # Phase-aware South Indian & home wellness tips
│   ├── types/
│   │   └── health.ts               # Shared TypeScript interfaces
│   └── App.tsx                     # Auth gate, live subscriptions, navigation shell
├── firestore.rules                 # Strict 2-verified-email security & schema rules
├── firebase-applet-config.example.json
├── vite.config.ts                  # Vite + PWA manifest + Workbox config
└── .env.example                    # Optional WebRTC TURN variables
```

---

## Firestore Data Model (`spaces/{spaceId}`)

Everything lives under a single private shared space document owned by the bootstrap owner UID and shared with at most **one** invited partner email:

| Subcollection / Doc | Purpose | Key Design Notes |
| :--- | :--- | :--- |
| `spaces/{spaceId}` | Space metadata | `ownerUid`, `ownerEmail`, `memberEmails` (max 2) |
| `profile/main` | Health baseline, Care Focus Modes &amp; comfort card | Safe live `getDoc` check before `updateDoc` vs. `setDoc` |
| `cycles/{cycleId}` | Monthly period records | Flow, peak pain, triggers, remedies, effectiveness |
| `dailyLogs/{yyyy-MM-dd}` | Optional daily entries | Flow, pain, BBT, LH, mucus, sleep, stress, mood, water, medications taken |
| `medications/{medId}` | Supplements &amp; medications | Dosage, frequency, optional reminder time, adherence streaks |
| `reminders/{reminderId}` | Cycle-aware reminders | Phase or day-offset triggers |
| `messages/{messageId}` | Real-time 2-person chat | Supports `text`, `voice`, `photo`, `pulse`, `care`, `viewOnce`, `viewedBy`, `reactions`, `replyToId`, `readBy` |
| `presence/{uid}` | Live typing indicator | Self-owned doc (`docId == request.auth.uid`) with expiring `typingUntilMs` |
| `careSignals/{signalId}` | One-tap Care Signals, Coupons &amp; Heartbeats | Instant banner + acknowledge flag (`heartbeat`, `order-*`, `care`) |
| `memories/{memoryId}` | 3-Tab Private Memory Vault | Standard keepsakes, `[CAPSULE:*]` Open-When letters, `[LOVEJAR]` cards, `[RELIEF_VOICE]` calm guide, `[BUCKET:*]` shared dreams |
| `countdowns/{countdownId}` | Shared countdowns | Title, target date, optional emoji |
| `calls/active` | WebRTC signaling doc | Cleared before each fresh offer so either partner can initiate calls cleanly |
| `calls/active/callerCandidates` | Caller ICE candidates | Cleared on start and end |
| `calls/active/calleeCandidates` | Callee ICE candidates | Cleared on start and end |

### Why Media Lives Inside Firestore (Spark Free-Tier Design)
Instead of requiring a paid Cloud Storage bucket or dealing with CORS setup:
- Chat photos are client-side compressed to JPEG (`≤ 260 KB`), vault photos (`≤ 320 KB`).
- Voice notes are capped at 35 seconds at low bitrate (`24 kbps`, `≤ 440 KB` base64).
- Firestore rules enforce strict string length limits (`<= 450000`) and inherit the exact same `isSpaceMember(spaceId)` access guard.

---

## WebRTC Call Signaling Flow

```mermaid
sequenceDiagram
  participant Caller
  participant Firestore as Firestore (calls/active)
  participant Callee

  Caller->>Firestore: Clear old ICE candidates & delete stale call doc
  Caller->>Caller: getUserMedia + createOffer + setLocalDescription
  Caller->>Firestore: Create calls/active (status: "ringing", offer SDP)
  Caller-->>Caller: Play soft ringback tone
  Firestore-->>Callee: Real-time snapshot (incoming ringing call)
  Callee-->>Callee: Play melodic ringtone + vibrate + persistent alert
  Callee->>Callee: Tap Answer → getUserMedia + setRemoteDescription + createAnswer
  Callee->>Firestore: Update calls/active (status: "connected", answer SDP)
  Firestore-->>Caller: Receive answer SDP → setRemoteDescription
  Caller<<->>Firestore: Exchange ICE candidates (callerCandidates / calleeCandidates)
  Caller<<->>Callee: Direct encrypted P2P Audio/Video stream
```

### Error Classification
`VideoCallOverlay.tsx` separates **Firestore signaling errors** (e.g., `permission-denied`) from **browser media `DOMException` errors** (`NotAllowedError`, `NotFoundError`, `NotReadableError`, `OverconstrainedError`, `SecurityError`) so users never see misleading camera permission messages. Desktop webcams that reject `facingMode` constraints automatically fall back to `{ audio: true, video: true }`.

---

## Offline Audio, Notifications & PWA Design

- **Audio (`src/lib/soundEffects.ts`):** Pure Web Audio API synthesis (zero external MP3 fetches, works 100% offline). Shared `AudioContext` is unlocked on the first user tap/click/key event.
- **Service Worker (`public/sw-notifications.js`):** Imported directly into Workbox via `importScripts`, listening for `notificationclick` to focus the existing PWA window and route straight to **Chat** (for calls/messages) or **Today** (for care signals).
- **Badge & Title:** Syncs the OS home-screen icon badge (`navigator.setAppBadge`) and flashes the browser tab title while a call is ringing.
- **Live Listeners:** `src/App.tsx` tracks `activeTab` inside a ref instead of recreating Firestore subscriptions on every tab change — reducing reads and ensuring an incoming call never slips between tabs.

---

## Discreet 4-Digit PIN Lock

- Stored strictly in `localStorage` as a **salted SHA-256 hash** (via Web Crypto API).
- Never uploaded to Firebase or any server.
- Auto-locks on `visibilitychange` whenever returning to the app (configurable in **Profile**).
