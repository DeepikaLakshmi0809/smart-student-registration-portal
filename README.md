# Smart Student Registration Portal

A React/Vite student portal for SRKR Engineering College. Firebase Authentication handles accounts, Cloud Firestore stores portal data, Firebase Storage stores private profile photos, and a callable Cloud Function performs privileged student-account deletion. The old Express/MongoDB backend is not started or used by the portal.

Student and administrator accounts both authenticate with Firebase Authentication. Administrator access requires a trusted Firebase Authentication custom claim (`admin: true`); Firestore rules and privileged Cloud Functions independently enforce that claim. Administrator accounts must be provisioned by a trusted operator; public student registration cannot grant the claim.

## Run the web app

Requirements: Node.js 20+ and npm.

1. Install the frontend dependencies from the repository root:

   ```powershell
   npm install
   ```

2. Keep the existing Firebase web configuration in `frontend/.env.local`. It must define:

   ```text
   VITE_FIREBASE_API_KEY=
   VITE_FIREBASE_AUTH_DOMAIN=
   VITE_FIREBASE_PROJECT_ID=
   VITE_FIREBASE_STORAGE_BUCKET=
   VITE_FIREBASE_MESSAGING_SENDER_ID=
   VITE_FIREBASE_APP_ID=
   ```

   These are Firebase client-app settings, not service-account credentials. Do not put an Admin SDK key or other private credential in Vite environment variables.

3. In the Firebase console, enable Email/Password sign-in, create a Firestore database, and enable Firebase Storage. Add the deployed portal domain to Authentication's authorized domains. Configure the password-reset email template to return to `/reset-password`.
4. Start the frontend:

   ```powershell
   npm run dev
   ```

   Vite prints the local URL. Build and preview with `npm run build` and `npm run preview`.

## Deploy the web app to Vercel

The root `vercel.json` builds the Vite workspace and rewrites client-side routes to the app entry point. Set the Vercel project Root Directory to the repository root, Build Command to `npm run build`, and Output Directory to `frontend/dist`. Add the six `VITE_FIREBASE_*` settings listed above to the Vercel Production environment (and Preview if needed), then redeploy after changing them.

The web app uses the Firebase SDK directly; it has no separate API base URL and does not call the legacy Express backend. Therefore, no API URL or Express CORS setting is needed for this Vercel deployment. Firebase Authentication's authorized domains must include the deployed Vercel domain. The `VITE_FIREBASE_*` values are public Firebase client configuration, not private server credentials.

## Deploy Firebase rules and functions

The root `firebase.json` maps Firestore, Storage, and Functions to their local configuration. Deployment is separate from local administrator provisioning. After reviewing and approving a deployment, install Firebase CLI and authenticate:

```powershell
npx firebase-tools login
```

Deploy only the Firestore rules to the explicitly selected project with:

```powershell
npx firebase-tools deploy --only firestore:rules --project "<firebase-project-id>"
```

Deploy Functions or Storage separately only when those specific changes are approved. Cloud Functions deployment requires a Firebase project with billing enabled. Never run a broad deployment just to provision an administrator.

### Provision one administrator securely

The local Admin SDK script grants the custom claim to one existing Firebase Authentication UID. It is not an HTTP endpoint, does not trust a Firestore role field, and does not change `users/{uid}`. It preserves any other custom claims, refuses to re-grant an already-admin UID, and requires typing the target UID interactively.

1. Create the intended administrator account in Firebase Authentication (or use an existing account). Copy its **UID** from Authentication > Users. Verify the Firebase project ID and UID carefully.
2. On a trusted machine, use Google Application Default Credentials for a Google account that has only the required Firebase Authentication user-management permissions in this project (for example, Firebase Authentication Admin). Install and authenticate the Google Cloud CLI if needed. Do not use or commit a service-account JSON key.
3. In an interactive PowerShell terminal, sign in with ADC and grant only that UID:

   ```powershell
   $env:FIREBASE_PROJECT_ID = "<firebase-project-id>"
   Remove-Item Env:GOOGLE_APPLICATION_CREDENTIALS -ErrorAction SilentlyContinue
   gcloud auth application-default login
   npm --prefix functions run admin:grant -- "<firebase-auth-uid>"
   ```

   Review the displayed project, UID, and email, then type the exact UID at the prompt. The command changes the live Authentication custom claim only when confirmed.
4. The custom claim enables administrator sign-in and privileged Firebase access. Clean up the project variable when done:

   ```powershell
   Remove-Item Env:FIREBASE_PROJECT_ID
   ```

The custom claim is the authorization source for administrator sign-in and privileged Firebase operations; changing `users/{uid}.role` in Firestore cannot grant admin access. After granting the claim, sign out and back in so Firebase Authentication issues a token containing the updated claim. Public student registration is restricted by rules to creating a `student` profile with pending status. Do not run this provisioning command until the target UID and project have been verified and provisioning is approved.

## Firestore data model

- `users/{uid}`: private profile, student ID, academic details, role label, registration status, registration/decision timestamps (`createdAt`, `approvedAt`, `rejectedAt`), optional rejection reason, and profile-photo path.
- `users/{uid}/academicRecords/{recordId}`: student ID, subject/code, marks and their configured maxima, total/max marks, grade, semester, and update metadata. The parent UID is the Firebase Authentication UID; demonstration rows have `isDemo: true`.
- `users/{uid}/attendance/{attendanceId}`: subject/code, attended/total classes, calculated percentage, and optional `isDemo: true`. The parent UID is the Firebase Authentication UID.
- `notifications/{notificationId}`: title, message, category, display date, creation timestamp, and `audience: "all"` for broadcasts or `audience: "student"` plus `recipientUid` for a targeted notice. Optional `isDemo: true` identifies example notices.
- `users/{uid}/notificationReads/{notificationId}`: per-student read timestamp; students can write only their own marker for an existing notification.
- `timetable/{entryId}`: day, subject/code, faculty, start/end time, classroom, `audience: "all"` for broadcasts or `audience: "student"` plus `studentUid` for a targeted schedule, optional department/course/year/semester targeting, and optional `isDemo: true`. Only custom-claim admins can manage entries; students can read broadcast schedules and schedules addressed to their UID.
- `settings/gradingRules`: admin-configurable A/B/C/D percentage thresholds.

Students can read only their own profile, academic records, attendance, notification-read markers, and profile photo. Academic and attendance access is scoped by `users/{request.auth.uid}/...`; only custom-claim admins can create or update these records. Students cannot update registration status, marks, grades, attendance, or notification data. Signed-in active students can read broadcast notifications (`audience: "all"`) and notices addressed to their UID, plus broadcast or UID-addressed timetable entries.

The administrator workspace reads and updates Firebase data. Firestore rules require the administrator custom claim for privileged reads and writes, and the `removeStudent` Cloud Function independently checks the claim before deleting an account. The frontend role check only controls navigation; it is not the authorization boundary. Student registration and student pages continue to use Firebase Authentication and Firestore.

The student portal includes protected Dashboard, My Profile, Academic Records, Attendance, Notifications, Registration Status, Timetable, and Settings pages. Notification read state is stored per student under that student's profile. Student logout clears Firebase authentication and redirects to `/login`. The student timetable remains available; the admin timetable management section and route have been removed. Existing timetable documents are not deleted.

```powershell
npx firebase-tools deploy --only firestore:rules
```

When a student has no matching Firestore rows for academic records or attendance, the portal displays an empty state instead of sample marks. Local preview examples remain for notifications and timetable only; they are not saved to Firestore. Firestore read failures are logged to the browser console with the project ID, signed-in UID, and Firebase error details. Preview notification items cannot be marked as read.

### Populating the student portal

Student pages display live data from their Firebase UID-scoped records; populate those records through the administrator workspace or another trusted server-side process.

The student pages listen to the student's UID subcollections and label Firestore demonstration content so it is not mistaken for verified academic information. Administrators can use a trusted server-side process to edit records and notifications.

If a student page reports a load error, the UI shows a friendly message and logs the Firebase error code, configured project ID, and signed-in UID to the browser console. Confirm that the `VITE_FIREBASE_PROJECT_ID` matches the project where the rules were deployed. If a student's records still do not appear, use the admin migration warnings to identify conflicting legacy UIDs or duplicate subjects; records with no matching UID or student ID need manual review. Never copy a different student's UID into a record.

## Account and record management

- Admin student creation makes a Firebase Authentication account, creates a pending Firestore profile, and sends a Firebase password-setup email.
- Admin student deletion calls the deployed `removeStudent` Cloud Function. It verifies the custom admin claim, disables the profile, removes the Auth account, and deletes that student's profile, UID-scoped academic records, attendance, and legacy top-level records.
- Configure Firebase Authentication email templates and authorized domains for setup/reset links.
- The legacy `backend/` directory remains in the workspace for reference but is excluded from npm workspaces and is not required to run the portal.
