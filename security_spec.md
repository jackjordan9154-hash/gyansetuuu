# GYANSETU Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **PII Isolation**: `/users/{userId}` documents contain PII (`email`, `city`, `state`) and are readable only by `request.auth.uid == userId` or verified Super Admin (`isAdmin()`).
2. **No Self-Privilege Escalation**: A newly registered user cannot create a profile with `role == 'super_admin'` or `verificationStatus == 'verified'` (teachers/school_admins start as `'pending'`; students start as `'verified'` for public study access). Users cannot mutate their own `role` or `verificationStatus` during updates.
3. **Cross-School Resource Boundary (Core Differentiator)**:
   - `learning_resources` with `visibility == 'public'` AND `approvalStatus == 'approved'` are readable by all users nationwide regardless of school.
   - `learning_resources` with `visibility == 'school_private'` are readable ONLY by verified members of the matching `schoolId`, the contributor, or Super Admin.
4. **Moderation Integrity**: Contributors always create `learning_resources` with `approvalStatus == 'pending'` (unless Super Admin). Approval/rejection is restricted to Super Admin or verified School Admin of the matching school.
5. **Private Student Records**: `quiz_attempts`, `study_tasks`, `bookmarks`, and `notifications` are strictly scoped to `resource.data.userId == request.auth.uid` (or Super Admin).
6. **Immutable Ownership & Timestamps**: `createdAt`, `userId`, `contributorUid`, `studentUid` cannot be modified after creation; `createdAt == request.time` on create and `updatedAt == request.time` on update.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Super Admin**: `CREATE /users/{uid}` with `role: "super_admin"` -> MUST DENY.
2. **Shadow Field Injection on Profile**: `UPDATE /users/{uid}` adding `isAdmin: true` -> MUST DENY.
3. **Role Mutation on Profile Update**: `UPDATE /users/{uid}` changing `role` from `"student"` to `"school_admin"` -> MUST DENY.
4. **Cross-User PII Read**: `GET /users/{otherUid}` as a non-admin student -> MUST DENY.
5. **Unverified Admin Email Spoof**: Request with admin email but `email_verified: false` -> MUST DENY.
6. **Cross-School Private Resource Read**: Student from School A reading `school_private` resource owned by School B -> MUST DENY.
7. **Self-Approving Uploaded Resource**: Student creating `learning_resources` with `approvalStatus: "approved"` -> MUST DENY.
8. **ID Poisoning**: Document ID > 128 chars or containing invalid symbols (`../evil`) -> MUST DENY.
9. **Spoofed Study Task Ownership**: Student A creating `study_tasks` with `userId: studentB` -> MUST DENY.
10. **Forged Timestamp**: Creating a `study_tasks` doc with client-backdated `createdAt` != `request.time` -> MUST DENY.
11. **Oversized Payload Denial-of-Wallet**: Submitting a `study_tasks` title > 160 chars -> MUST DENY.
12. **Audit Log Tampering**: Non-admin attempting to update or delete `/audit_logs/{logId}` -> MUST DENY.
