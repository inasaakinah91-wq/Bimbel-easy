# Security Specification — Bimbel 3-Role Application

## 1. Data Invariants
1. **Strict RBAC Isolation**:
   - Only the bootstrapped admin (`inasaakinah91@gmail.com` with verified email) or users explicitly listed in `/admins/{uid}` hold `admin` privileges.
   - Only users whose `/users/{uid}.role == 'tutor'` hold `tutor` privileges.
   - Self-registration in `/users/{uid}` defaults strictly to `role: 'parent'`, unless the verified email matches a pre-created Admin `/roleAssignments/{emailKey}` document or the bootstrapped admin email.
   - Non-admin users cannot elevate or modify their own `role`, `uid`, `email`, or `tutorId`.
2. **PII & Parent Scoping**:
   - `/users`, `/tutors`, `/roleAssignments`, and `/admins` are never globally readable by arbitrary signed-in users.
   - `/students`, `/attendance`, `/assessments`, `/progressReports`, and `/sppRecords` are readable by Parents **only** when `resource.data.parentUid == request.auth.uid` or `resource.data.parentEmail == request.auth.token.email.lower()` (with `email_verified == true`).
   - `/tutorAttendance` is accessible only by `admin` (all records) or `tutor` (only records matching their own verified lowercase `tutorEmail`); Parents have zero access.
3. **Referential & Temporal Integrity**:
   - Child records (`attendance`, `assessments`, `progressReports`, `sppRecords`) cannot be created without an existing `/students/{studentId}` parent document; `/tutorAttendance` cannot be created without an existing `/tutors/{tutorId}` document.
   - `createdAt` must equal `request.time` on creation and remain immutable on updates; `updatedAt` must equal `request.time`.
   - Document IDs must match `^[a-zA-Z0-9_\\-]+$` and stay within `<= 128` characters.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Role Self-Escalation on Signup**: Parent creates `/users/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
2. **Role Escalation on Update**: Tutor updates `/users/{uid}` changing `role: 'admin'` -> `PERMISSION_DENIED`.
3. **Shadow Ghost Field**: Tutor creates `/students/{id}` with extra field `isVerified: true` -> `PERMISSION_DENIED`.
4. **Unverified Email Spoof**: Request with matching admin email where `email_verified: false` -> `PERMISSION_DENIED`.
5. **Cross-Parent Student Snooping**: Parent A attempts `get` or `list` on Parent B's `/students/{id}` or `/sppRecords/{id}` -> `PERMISSION_DENIED`.
6. **Parent Tampering with SPP**: Parent attempts `update` on `/sppRecords/{id}` setting `status: 'lunas'` -> `PERMISSION_DENIED`.
7. **Parent Tampering with Student Fee**: Parent updates `/students/{id}` changing `sppAmount: 0` -> `PERMISSION_DENIED`.
8. **Tutor Deleting Financial or Tutor Attendance Records**: Tutor attempts `delete` on `/sppRecords/{id}` or `/tutorAttendance/{id}` -> `PERMISSION_DENIED`.
9. **Tutor Modifying Programs**: Tutor attempts `create` or `update` on `/programs/{id}` -> `PERMISSION_DENIED`.
10. **Orphan Attendance Record**: Tutor creates `/attendance/{id}` with non-existent `studentId: 'ghost_student'` or `/tutorAttendance/{id}` with non-existent `tutorId` -> `PERMISSION_DENIED`.
11. **ID Poisoning**: Write to `/students/invalid$id*1500chars...` -> `PERMISSION_DENIED`.
12. **Tutor Attendance Spoofing**: Tutor A attempts to create `/tutorAttendance/{id}` for Tutor B or list another Tutor's attendance -> `PERMISSION_DENIED`.
