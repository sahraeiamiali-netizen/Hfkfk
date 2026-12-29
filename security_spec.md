# Security Specification — Atlas Front Online & Store

## 1. Data Invariants
1. A `UserProfile` document can only be read or modified by its owning `request.auth.uid`.
2. New profiles always initialize with `gems == 100`, `isVip == false`, `ownedPackIds.size() == 0`, `wins == 0`, and `matchesPlayed == 0`.
3. `PurchaseReceipt` documents under `/users/{userId}/purchases` are append-only immutable receipts belonging strictly to `userId`.
4. `OnlineRoom` documents enforce `playerUids.size() <= maxPlayers <= 4`, valid server region/scenario/status enums, and server timestamps (`request.time`).
5. Once `OnlineRoom.status == 'finished'`, the room is terminally locked against further updates.
6. Only members currently listed in the parent `OnlineRoom.playerUids` can read/create `RoomAction` documents (Master Gate via `get()`).
7. `RoomSeat` writes require `seatUid == request.auth.uid` and valid parent `OnlineRoom`.

## 2. Dirty Dozen Adversarial Payloads
1. Create `/users/alice` as `bob` (Identity Spoofing).
2. Create `/users/alice` with `gems: 999999` and `isVip: true` (Self-assigned privilege).
3. Update `/users/alice` adding shadow field `isAdmin: true` (Shadow update).
4. Read `/users/alice/purchases/p1` as `bob` (PII/ledger leak).
5. Delete `/users/alice/purchases/p1` as `alice` (Receipt tampering).
6. Update `/online_rooms/rm1` with `id` > 128 chars or junk characters (ID poisoning).
7. Update `/online_rooms/rm1` after `status == 'finished'` (Terminal lock bypass).
8. Create `/online_rooms/rm1/actions/a1` as non-member `charlie` (Master Gate bypass).
9. Create `/online_rooms/rm1/actions/a1` spoofing `actorUid: 'alice'` while signed in as `bob`.
10. Update `/online_rooms/rm1` injecting `createdAt` from client clock instead of `request.time`.
11. Update `/online_rooms/rm1` changing `hostUid` to attacker UID (Immortal field bypass).
12. List `/online_rooms` unauthenticated (Blanket read attempt).
