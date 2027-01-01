# Contributing to Thuli (துளி)

Thank you for helping make **Thuli** gentler, safer, and easier for couples everywhere to fork and gift to someone they love!

---

## Our Design Values

Before submitting a change, keep these core principles in mind:

1. **Calm over clutter:** Warm, quiet, generous whitespace. Avoid noisy pop-ups, broken-streak guilt, or distracting animations.
2. **Privacy first:** Never introduce third-party analytics, ads, trackers, or unrequested external AI calls touching health logs or private chat.
3. **Free-tier friendly:** Everything should run comfortably on Firebase Spark + Vercel Hobby without forcing paid upgrades.
4. **Accessible & bilingual-ready:** Use clear labels, high contrast, comfortable touch targets (`≥ 40px`), and keep strings compatible with English ↔ Tamil (`src/lib/i18n.ts`).

---

## How to Contribute

1. **Fork** the repository and create a branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. **Install & run locally** following [`docs/SETUP.md`](docs/SETUP.md).
3. **Make focused changes** with clean, strict TypeScript (no unused imports or `any` shortcuts).
4. **Verify before pushing:**
   ```bash
   npm run lint
   npm run build
   ```
5. **Open a Pull Request** describing what you built, why it helps couples, and screenshots if you changed the UI.

---

## Great First Contributions

- Additional language translations (Hindi, Malayalam, Telugu, Spanish, etc.)
- Partner-customizable names & dedication editor inside **Profile** (so new users don’t need to edit source files when forking!)
- Additional cycle-synced wellness tips & recipes
- Optional Capacitor wrapper guide for native Android `.apk` builds
- Accessibility and keyboard-navigation refinements

---

## Security Rule Changes

If your PR modifies `firestore.rules`:
- Keep every collection locked behind `isSpaceMember(spaceId)` and verified emails (`isVerified()`).
- Validate field types, allowed keys (`hasOnly`), and string/array length limits.
- Never allow one member to alter immutable fields (`spaceId`, `ownerId`, `createdAt`).

Thank you for being kind and respectful — please review our [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
