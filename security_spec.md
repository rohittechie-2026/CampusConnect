# CampusConnect Security Specification

## 1. Data Invariants
1. A user account in `/users/{userId}` can only be created by the verified owner (`request.auth.uid == userId`), and non-admin users cannot self-assign `faculty` or `admin` roles.
2. Only verified Administrators (`isAdmin()`) can create/delete departments, courses, faculty directory entries, timetable slots, placement drives, and manage `/admins/{adminId}`.
3. Faculty (`isFaculty()`) or Admins (`isAdmin()`) can create/update assignments, QR attendance sessions, attendance records, study materials, and examination marks.
4. Students can only read their own attendance, submissions, exam marks, leave applications, placement applications, and personal notifications; they cannot modify grades, marks, or leave approval status.
5. All document IDs must match `^[a-zA-Z0-9_\-]+$` and stay within 128 characters. All strings enforce strict maxLength bounds.
6. Every write enforces `request.auth.token.email_verified == true` and strict key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write**: Any read or write with `request.auth == null`.
2. **Unverified email write**: `request.auth.token.email_verified == false` attempting to create a submission or notice.
3. **Self-assigned Admin privilege escalation**: Non-admin user creating `/users/{uid}` with `role: "admin"`.
4. **Role tampering on profile update**: Student updating `/users/{uid}` changing `role` from `"student"` to `"faculty"`.
5. **Shadow field injection**: Creating a `/notices/{id}` with extra ghost field `isVerified: true`.
6. **ID poisoning**: Creating `/departments/../../etc/passwd` or a 500-char document ID.
7. **PII scraping**: Student calling `list` on `/users` to enumerate other students' emails and phone numbers.
8. **Cross-student submission forgery**: Student A creating `/submissions/{id}` with `studentUid: "student_B_uid"`.
9. **Self-grading exploit**: Student updating `/submissions/{id}` changing `marksAwarded: 100, status: "graded"`.
10. **Leave self-approval**: Student updating `/leaves/{id}` changing `status: "Approved"`.
11. **Exam marks tampering**: Student creating or updating `/marks/{id}` to raise their `externalMarks`.
12. **Timestamp / owner spoofing**: Updating `/notices/{id}` and mutating `authorUid` or `createdAt`.
