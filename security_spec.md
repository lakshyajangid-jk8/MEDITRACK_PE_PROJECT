# MediTrack Firestore Security Specification

## 1. Data Invariants
1. **Owner-Only PII Isolation**: `/users/{userId}` contains user email and preferences and may only be read, created, or updated by `request.auth.uid == userId` with a verified email.
2. **Master Gate Relational Sync**: `/users/{userId}/medicines/{medicineId}` and `/users/{userId}/familyMembers/{memberId}` cannot be created unless the parent `/users/{userId}` document exists and `incoming().userId == request.auth.uid`.
3. **Immutable Ownership & Creation Timestamps**: `userId`/`uid` and `createdAt` cannot be modified after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
4. **Strict Payload Boundaries**: Every string, array, integer, and document ID is strictly type-checked and size-bounded to prevent resource poisoning or shadow fields.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read on `/users/userA`.
2. Unauthenticated write on `/users/userA/medicines/med1`.
3. Cross-user read on `/users/userA/medicines/med1` authenticated as `userB`.
4. Cross-user list query on `/users/userA/medicines` authenticated as `userB`.
5. Spoofed `userId` (`userB`) when `userA` creates `/users/userA/medicines/med1`.
6. Unverified email (`email_verified: false`) attempting create/update on `/users/userA/medicines/med1`.
7. Shadow field injection (`isAdmin: true`) on `/users/userA` or `/users/userA/medicines/med1`.
8. Oversized ID poisoning (`150`-char document ID or invalid characters `$bad/id`) on `/users/userA/medicines/{id}`.
9. Invalid category (`"Candy"`) or negative quantity (`-5`) on `/users/userA/medicines/med1`.
10. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time`.
11. Mutating immutable `createdAt` or `userId` during an `update` on `/users/userA/medicines/med1`.
12. Unbounded `storageLocations` array (`> 20` items) or `reminderDays` array (`> 5` items) on `/users/userA`.
