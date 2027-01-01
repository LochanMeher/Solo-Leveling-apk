# SOLO LEVELING — Firestore Security Specification

## 1. Master Source of Truth & Data Invariants
- **Master Document**: `/hunters/{userId}` holds the linked hunter's identity (`uid`, verified `email`) and compact progress summary.
- **PII Isolation**: Only the owning authenticated user (`request.auth.uid == userId`) or the verified admin (`request.auth.token.email_verified == true && request.auth.token.email == 'lochanmeherkhaspa0419@gmail.com'`, or `/admins/$(request.auth.uid)`) may read or list `/hunters/{userId}`.
- **Subcollections**:
  - `/hunters/{userId}/cloudState/{docId}` (specifically `main`) requires parent `/hunters/{userId}` to exist and restricts access to owner or verified admin.
  - `/hunters/{userId}/sessions/{sessionId}` requires parent `/hunters/{userId}` to exist and restricts access to owner or verified admin.
- **Activity Log**: `/activity/{eventId}` may be created only by verified signed-in users for themselves (`ownerId == request.auth.uid` and `email == request.auth.token.email`), and read/listed only by the owner or verified admin.
- **Admin Collection**: `/admins/{userId}` is locked (`allow read, write: if false;`) from all client SDKs.
- **Immutability & Timestamps**: `uid`, `ownerId`, and `createdAt` are immutable after create. All `createdAt` / `updatedAt` fields must equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. **Unverified Admin Spoof**: `email: "lochanmeherkhaspa0419@gmail.com"`, `email_verified: false` attempting `list /hunters` → **DENIED**
2. **Cross-User PII Read**: User B attempting `get /hunters/{userA}` → **DENIED**
3. **Cross-User State Write**: User B attempting `update /hunters/{userA}/cloudState/main` → **DENIED**
4. **Blanket List Scraping**: Non-admin user attempting `list /hunters` without admin claim → **DENIED**
5. **Shadow Field Injection on Create**: Creating `/hunters/{uid}` with extra field `isAdmin: true` → **DENIED**
6. **Shadow Field Injection on Update**: Updating `/hunters/{uid}` with extra field `role: "admin"` → **DENIED**
7. **Owner ID Spoofing**: Creating `/hunters/{uid}/sessions/{id}` with `ownerId: "victimUid"` → **DENIED**
8. **Email Spoofing in Activity**: Creating `/activity/{id}` with `email: "lochanmeherkhaspa0419@gmail.com"` when token email is different → **DENIED**
9. **Client Timestamp Forgery**: Creating `/hunters/{uid}` with client-supplied `createdAt` != `request.time` → **DENIED**
10. **Self-Admin Escalation**: Writing to `/admins/{uid}` from client SDK → **DENIED**
11. **Oversized ID Poisoning**: Creating `/hunters/{uid}/sessions/{150-char-invalid-id}` → **DENIED**
12. **Value Poisoning**: Updating `/hunters/{uid}` with `level: -50` or `hunterName` > 80 chars or non-number `totalXP: "99999"` → **DENIED**
