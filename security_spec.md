# Firestore Security Specifications for GenChat

This specification maps the GenChat application fields, collections, and security constraints to Attribute-Based Access Control (ABAC) invariants.

## Useful Primitives

1. `isValidId(id)`: Checks string length, format, and size.
2. `isSignedIn()`: Checks `request.auth != null`.
3. `isEmailVerified()`: Enforces `request.auth.token.email_verified == true`.
4. `incoming()`: Safe accessor for `request.resource.data`.
5. `existing()`: Safe accessor for `resource.data`.
6. `isOwner(uid)`: `request.auth.uid == uid`.

---

## 1. Data Invariants

1. **User Accounts Integrity**:
   - A user profile (`users/{uid}`) can only be created or modified by the authenticated user whose `uid` matches the document ID.
   - Users cannot update their own `email` or sensitive identity properties to spoof others.
   - Profile-level settings are strictly scoped to the owner during creation and modifications.

2. **Chat Visibility & Messaging Rules**:
   - Chats (`chats/{chatId}`) can only be read or modified by users who are explicitly listed in the `members` array.
   - Messages under `/chats/{chatId}/messages/{messageId}` can only be read, created, or customized if the active user is currently a verified member of the parent chat.
   - Self-updating other users' unread counts or sending messages impersonating another user is strictly rejected.
   - A user can only remove or "unsend" (update text to empty/italic) their own messages.
   - Reactions can only be modified by adding or removing one's own `uid` from the relevant map lists.

---

## 2. The "Dirty Dozen" Payloads

Here are twelve highly malicious payloads designed to crack the laws of identity, integrity, and state, and how our rule gates reject them:

1. **Spoofed Registration**:
   - *Attack*: Attempt to write to `/users/attackerUID` with `email` set to another user's email, or `currentlyStatus` containing an excessively large payload.
   - *Gate*: `isValidUser` validates standard sizes and format, and `request.auth.uid == uid` enforces matching user accounts.
2. **User PII Leak Harvesting**:
   - *Attack*: Attempt to run a global listing of `/users` to scrape email addresses.
   - *Gate*: Restricts user lists and gets unless authenticated.
3. **Impersonated Chat Creation**:
   - *Attack*: Create a chat containing members `['victimUID', 'attackerUID']` where `createdBy` is set to `victimUID`.
   - *Gate*: `incoming().createdBy == request.auth.uid`.
4. **Chat Membership Expansion**:
   - *Attack*: An external non-member attacker attempts to inject themselves into `chats/{chatId}/members` to join a private room.
   - *Gate*: Read / update checks require the existing or incoming document's members to correspond to the requester (`request.auth.uid in existing().members`).
5. **Alien Messages**:
   - *Attack*: Create message `/chats/{chatId}/messages/msg123` with a senderId matching a premium/victim UID from outside the chat.
   - *Gate*: Sender ID must match the current request UID (`incoming().senderId == request.auth.uid`) and requester must be a member of the parent chat document.
6. **Double Unread-Reset Abuse**:
   - *Attack*: Attackers increment unread counts of other users to astronomical figures, triggering system resource exhaustion.
   - *Gate*: `affectedKeys().hasOnly()` controls precise actions for unread incrementing / joining.
7. **Phantom Reply Spoofing**:
   - *Attack*: Creating a message containing `replyTo` referring to an arbitrary text that never existed.
   - *Gate*: Structure validation requires matching formats.
8. **Malicious Reaction Injection**:
   - *Attack*: Writing a message reaction entry where the emoji represents a 5MB payload or inserts other users' UIDs into the reaction array.
   - *Gate*: Reactions restricted to small valid emoji strings and ensures array element additions only include active `request.auth.uid`.
9. **Rogue Message Deletion**:
   - *Attack*: Authenticated recipient attempts to delete a sender's embarrassing message.
   - *Gate*: Message updates (such as unsending) strictly require `existing().senderId == request.auth.uid`.
10. **Time Machine Exploits**:
    - *Attack*: Sending a message with a spoofed historic timestamp `2012-01-01` or futuristic scheduled times outside validation.
    - *Gate*: Requires `incoming().timestamp == request.time`.
11. **Rogue Settings Poisoning**:
    - *Attack*: Overwriting general chat presets with an extremely large payload.
    - *Gate*: Standard size boundaries on settings schemas.
12. **Presence Hijacking**:
    - *Attack*: Overwriting other users' online statuses to confuse active chats.
    - *Gate*: `users/{uid}` updates are locked to the respective owner.
