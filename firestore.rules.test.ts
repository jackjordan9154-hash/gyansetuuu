/**
 * GYANSETU Firestore Security Rules Test Specification (Dirty Dozen Adversarial Suite)
 * Validates Identity, Integrity, Cross-School Isolation, and State Locking.
 * Run against Firebase Emulator Suite with @firebase/rules-unit-testing.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
  rationale: string;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Reject self-assigned super_admin role on registration',
    collection: '/users/{uid}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Only allow student/teacher/school_admin/parent during registration; block super_admin.',
  },
  {
    id: 2,
    name: 'Reject shadow field injection (isAdmin: true) on profile update',
    collection: '/users/{uid}',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidUserProfile enforces keys().hasOnly(...) and update enforces affectedKeys().hasOnly(...).',
  },
  {
    id: 3,
    name: 'Reject self-promotion from student to school_admin on profile update',
    collection: '/users/{uid}',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'incoming().role == existing().role blocks role tampering by non-admins.',
  },
  {
    id: 4,
    name: 'Reject cross-user PII profile read',
    collection: '/users/{otherUid}',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'PII isolation strictly limits reads to isOwner(userId) or isAdmin().',
  },
  {
    id: 5,
    name: 'Reject unverified email spoof on admin operations',
    collection: '/schools/{schoolId}',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'isAdmin() requires request.auth.token.email_verified == true.',
  },
  {
    id: 6,
    name: 'Reject cross-school access to SCHOOL_PRIVATE learning resource',
    collection: '/learning_resources/{resourceId}',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'school_private resources require isSameSchool(existing().schoolId), contributor, or admin.',
  },
  {
    id: 7,
    name: 'Allow cross-school student access to approved PUBLIC learning resource',
    collection: '/learning_resources/{resourceId}',
    operation: 'get',
    expected: 'ALLOWED',
    rationale: 'Core GyanSetu differentiator: approved public resources are discoverable nationwide.',
  },
  {
    id: 8,
    name: 'Reject contributor self-approving uploaded learning resource',
    collection: '/learning_resources/{resourceId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Non-admin uploads must enter moderation with approvalStatus == "pending".',
  },
  {
    id: 9,
    name: 'Reject path ID poisoning (> 128 chars or special characters)',
    collection: '/study_tasks/{badId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId() enforces regex ^[a-zA-Z0-9_\\-]+$ and length <= 128.',
  },
  {
    id: 10,
    name: 'Reject spoofed study task ownership (userId != auth.uid)',
    collection: '/study_tasks/{taskId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidStudyTask enforces data.userId == request.auth.uid.',
  },
  {
    id: 11,
    name: 'Reject forged client timestamp on quiz attempt creation',
    collection: '/quiz_attempts/{attemptId}',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Temporal integrity enforces incoming().createdAt == request.time.',
  },
  {
    id: 12,
    name: 'Reject non-admin modification or deletion of audit_logs',
    collection: '/audit_logs/{logId}',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    rationale: 'Audit logs are strictly append-only (allow update, delete: if false).',
  },
];
