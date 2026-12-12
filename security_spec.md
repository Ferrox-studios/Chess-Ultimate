# Security Specification — Chess Ultimate Firestore Rules

## 1. Data Invariants
1. A `UserProfile` document (`/users/{userId}`) can only be created or updated by `userId` with a verified email, and contains zero PII (`email`, `phone`, `address` are forbidden).
2. A `UsernameClaim` (`/usernames/{usernameLower}`) is immutable once claimed and must map `uid == request.auth.uid` with lowercase regex `^[a-z0-9_]{3,20}$`.
3. A `MatchRecord` (`/users/{userId}/matches/{matchId}`) belongs exclusively to `userId` and is immutable after creation.
4. A `Friendship` (`/friendships/{friendshipId}`) requires deterministic sorted ID `user1Uid_user2Uid`, both users existing in `/users`, `requesterUid == request.auth.uid`, and ONLY `recipientUid` may transition `status` from `'pending'` to `'accepted'`.
5. A `FriendGame` (`/games/{gameId}`) can only be created between two users with an `'accepted'` friendship; moves can only be written by the player whose `turn` it currently is; and terminal states (`'finished'`, `'declined'`) are permanently locked against further updates.

## 2. Adversarial "Dirty Dozen" Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read or write on `/users/{userId}` or `/games/{gameId}`.
2. Creating `/users/{otherUid}` with `uid` spoofed to `request.auth.uid`.
3. Adding an unapproved shadow field (e.g. `isAdmin: true`) on `/users/{userId}` or `/games/{gameId}`.
4. Creating a `/usernames/taken` document claiming another user's `uid`.
5. Attempting `list` on `/users` or `/usernames` to scrape all players.
6. Creating a `/friendships/{id}` where `requesterUid != request.auth.uid` or `status == 'accepted'` immediately.
7. Requester updating their own outgoing `/friendships/{id}` to `status: 'accepted'` instead of recipient.
8. Creating a `/games/{gameId}` with a user who is NOT an accepted friend.
9. Making a move in `/games/{gameId}` when it is the opponent's turn (`turn != myColor`).
10. Updating a `/games/{gameId}` document after `status == 'finished'`.
11. Injecting a 1MB string into `fen`, `movesStr`, or document ID `{gameId}`.
12. Passing a client-forged `createdAt` or `updatedAt` timestamp instead of `request.time`.
