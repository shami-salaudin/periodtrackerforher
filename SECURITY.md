# Security & Privacy Policy

Because **Thuli** handles deeply personal health logs, private messages, photos, and live calls, security and privacy come before everything else.

---

## Built-in Protections

- **Strict 2-person database lock:** `firestore.rules` requires `email_verified == true` and allows access solely to the bootstrap owner UID and one invited partner email inside `spaces/{spaceId}`.
- **Schema & size validation:** Every Firestore write is validated for allowed fields, types, immutable ownership, and maximum payload lengths.
- **No external tracking:** Zero ad SDKs, zero analytics scripts, and zero third-party AI APIs touching private logs or messages.
- **Local-only 4-digit PIN:** Stored in browser `localStorage` as a salted SHA-256 hash — never transmitted to any server.
- **Encrypted transit & calls:** HTTPS for all web/Firebase traffic and DTLS/SRTP encryption for WebRTC voice and video calls.

---

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report it privately via **GitHub Security Advisories** (**Security → Report a vulnerability** on this repository) with:
- A brief description of the issue and its impact.
- Steps to reproduce.
- Any suggested fix (optional).

We will review and respond as promptly as possible.

---

## Pre-Publish Checklist for Public Forks

Before making your own fork **Public** on GitHub, verify that you have **never** committed:
- `.env` or `.env.local` files containing private `VITE_TURN_*` credentials or secrets.
- Firebase Admin **service account JSON keys**.
- Personal partner data, JSON backups, CSV/PDF exports, or screenshots showing private messages/health logs.
- Hardcoded personal email addresses you prefer to keep private (replace them in `src/lib/spaceService.ts` and `firestore.rules` before publishing, or keep your personal fork **Private**).

*(Note: Firebase **client** config values like `apiKey` and `projectId` are public identifiers by design — actual security is enforced strictly by `firestore.rules` and Firebase Auth Authorized Domains.)*
