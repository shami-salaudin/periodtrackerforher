# Thuli Security Spec — 2-Person Private Space

## 1. Data Invariants
1. Default-deny catch-all at root blocks every unmatched path.
2. Only the configured bootstrap owner email (`owner@example.com` placeholder) with `email_verified == true` may create `spaces/{spaceId}`.
3. `spaces/{spaceId}` holds at most 2 lowercase verified emails in `memberEmails`, and `ownerEmail` must always remain inside `memberEmails`.
4. Only the space owner (`request.auth.uid == ownerUid`) may update `partnerEmail` / `memberEmails` or delete the space.
5. Every subcollection document (`profile`, `cycles`, `dailyLogs`, `medications`, `reminders`, `messages`, `presence`, `careSignals`, `memories`, `countdowns`, `calls`) requires `exists(spaces/{spaceId})` and `isSpaceMember(spaceId)` (verified email in `memberEmails` OR `uid == ownerUid`).
6. Every `allow list` verifies `isSpaceMember(spaceId) && resource.data.spaceId == spaceId` — zero client-delegated security.
7. Immutable fields (`spaceId`, `ownerId`, `ownerUid`, `ownerEmail`, `createdAt`) cannot be altered on update.
8. All timestamps (`createdAt`, `updatedAt`) must equal `request.time`.
9. Every string enforces `.size()` bounds; every array enforces `.size() <= MAX` and element typing; every ID enforces `^[a-zA-Z0-9_\-]+$`.
10. Legacy `/users/{userId}/**` paths remain strictly owner-only.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Third-person read**: Random verified user attempts `get /spaces/{spaceId}` -> DENIED.
2. **Third-person cycle read**: Random verified user attempts `list /spaces/{spaceId}/cycles` -> DENIED.
3. **Unverified email spoof**: Attacker signs up with partner email (`email_verified == false`) and calls `get /spaces/{spaceId}` -> DENIED.
4. **3-person expansion**: Owner attempts update with `memberEmails: [a, b, c]` (size 3) -> DENIED.
5. **Owner lockout**: Owner attempts update removing `ownerEmail` from `memberEmails` -> DENIED.
6. **Partner privilege escalation**: Partner attempts update on `/spaces/{spaceId}` to change `memberEmails` or `ownerUid` -> DENIED.
7. **Unauthorized space creation**: Non-owner verified user tries to create `/spaces/{spaceId}` -> DENIED.
8. **Shadow ghost field**: Valid member sends `{ ..., isAdmin: true }` on cycle create/update -> DENIED via `hasOnly()`.
9. **Identity spoofing**: Member creates cycle with `ownerId: "someone-else"` -> DENIED.
10. **Cross-space poisoning**: Member creates cycle under `{spaceId}` with `spaceId: "other-space"` -> DENIED.
11. **Timestamp tampering**: Member creates log with client `updatedAt: 2020-01-01` instead of `request.time` -> DENIED.
12. **Value poisoning / oversized ID**: Member sends `notes` of 5,000 chars or `cycleId` of 200 chars -> DENIED.
