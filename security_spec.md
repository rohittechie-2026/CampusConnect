# CampusConnect Security Specification

## 1. Authentication & Role Model
- **Identity Provider**: Firebase Authentication with verified Google OAuth (`email_verified == true` enforced in both `firestore.rules` and `server.ts` `/api/ai/*` middleware).
- **Roles**: `student`, `faculty`, `admin`.
- **Bootstrap Admin**: `rsairohit2026@gmail.com` is recognized by `isBootstrapAdmin()` in `firestore.rules` and automatically provisioned with an `admins/{uid}` marker on sign-in.
- **Role Escalation Prevention**: Users can self-provision `/users/{uid}` only with `role: 'student'` unless they are already an admin. Profile self-updates are restricted to `displayName`, `phone`, `bio`, `avatarUrl`, and `updatedAt`.

## 2. Firestore Access Control Summary
- **Global Default Deny**: `match /{document=**} { allow read, write: if false; }` at root.
- **Institutional Catalogs** (`departments`, `courses`, `facultyDirectory`, `timetable`, `studyMaterials`, `notices`, `events`, `placements`): Readable by verified users; writable only by admins (or faculty for course materials, notices, and events).
- **PII & Academic Records** (`studentDirectory`, `attendance`, `submissions`, `marks`, `leaves`, `messages`, `eventRegistrations`, `placementApplications`, `notifications`): Students can list/read only their own records (plus broadcast notifications and active QR sessions / published assignments); faculty and admins can manage instructional records.
- **QR Attendance Integrity**: Student QR self-check-in requires `method == 'qr'`, `status == 'present'`, and server-side verification that `qrSessions/{qrSessionId}.active == true` and matches `courseId`.

## 3. Server-Side AI Proxy (`/api/ai/*`)
- `GEMINI_API_KEY` stays strictly in server `process.env`.
- Requests to `/api/ai/study-assistant` and `/api/ai/plagiarism-check` require a valid Firebase ID token verified via `identitytoolkit.googleapis.com/v1/accounts:lookup`.
- All request payloads are length-bounded and sanitized before forwarding to Gemini (`gemini-4-hydrogen`).
