# SmartSched AI

SmartSched AI is a university timetable and scheduling app built with React Native (Android). It connects to a Supabase backend for accounts, data, and rules. Registrars, Heads of Department (HODs), and Faculty each see only what their role allows, and the database enforces those rules on every request.

## Features

- **Role-based access**
  - **Registrar:** manages all departments, accounts, timetable publishing, reports, sign-in history, and audit logs.
  - **HOD:** manages their own department's faculty, courses, sections, rooms, timetable, and availability.
  - **Faculty:** views their own classes, calendar, and availability, and gets notified about their timetable.
- **Accounts**
  - Registrar creates HOD and Faculty accounts, edits them, suspends them, or deletes them.
  - Registrar account is set up on first run; further Registrars must be added by the database administrator.
  - Password change, password reset by email code, and sign-out of other devices.
  - Automatic sign-out after 15 minutes of inactivity.
- **Timetable workflow**
  - Classes start as **draft**, the HOD submits them for approval, and the Registrar **publishes** them.
  - Teachers see only published classes.
  - Editing a live class returns it to draft until it is published again.
- **Clash and room rules**
  - The database blocks any teacher, section, or room clash, and any class in a room that doesn't match the course type or size.
  - The same rules apply to every class, across all departments.
  - HODs can only assign rooms from their own department.
- **AI Scheduling**
  - Suggests free slots for a course, section, and teacher, checked on the server against every class.
  - Ranking prefers lighter days for the teacher and spreads a section's classes across the week.
  - Suggestions are added as drafts.
- **Availability:** teachers mark free or off blocks, saved immediately.
- **Conflicts:** live list of any clashes in the timetable.
- **Notifications:** saved alerts, plus live clash alerts. Each user's settings control what they see.
- **Reports:** live analytics on workload, room use, departments, clashes, and classes per day. Export to CSV and Excel (.xlsx).
- **Audit logs:** every create, update, and delete is recorded automatically by the database.
- **Settings:** notification preferences saved per user, dark mode remembered on the phone, password change, device list, and login history.
- **Calendar:** a weekly view of a teacher's classes.

## Screens

Splash · Welcome · Sign in · Request/Set up Registrar · Forgot password · Reset code · New password · Dashboard · Timetable · Faculty · Departments · Courses · Sections · Rooms · Availability · Calendar · AI Scheduling · Conflicts · Notifications · Reports · Accounts · Sign-in history · Audit logs · Profile · Settings

## Tech stack

- **App:** React Native 0.87, React 19, JavaScript
- **Charts:** react-native-svg
- **Backend:** Supabase (PostgreSQL, Auth, Row Level Security, Edge Functions)
- **Storage on device:** AsyncStorage (login session, device ID, theme)
- **Exports:** react-native-fs, react-native-share, xlsx

## Project structure

```
smartSchedAi/
├── android/                  Native Android project
├── src/
│   ├── App.js                Navigation and session handling
│   ├── components/           Shared UI: AppShell, DrawerMenu, InactivityGuard, ui.js
│   ├── data/sampleData.js    Shared day list and helper data (no longer the source of records)
│   ├── lib/
│   │   ├── supabase.js       Supabase client (URL and publishable key)
│   │   ├── auth.js           Sign-in, accounts, sessions, devices, password reset
│   │   ├── data.js           All database reads and writes
│   │   └── prefs.js          Theme stored on the device
│   ├── navigation/menu.js    Drawer items and the roles that can see them
│   ├── screens/              One file per screen
│   ├── styles/colors.js      Single source of colors
│   ├── theme/theme.js        Light and dark theme provider
│   └── utils/
│       ├── permissions.js    Role and department scope (UI level)
│       ├── conflicts.js      Clash and room-fit checks
│       ├── clashes.js        Builds the list of clashes
│       ├── reportData.js     Report calculations
│       └── exporter.js       CSV and Excel export
└── supabase/functions/       Edge Functions (create-account, manage-account)
```

## Security model

- **Authentication:** Supabase Auth with email and password. Sessions are stored on the phone and refreshed automatically.
- **Authorization:** Row Level Security policies on every table check the signed-in user's role and department. The app's permission checks only hide what a user shouldn't see; the database is the real enforcement.
- **Server-only actions:** creating, editing, suspending, and deleting accounts run in Edge Functions. Only a signed-in Registrar can call them, and the function re-checks this on every request.
- **Protected rules:** clash and room checks, the publish workflow, and the audit log run as database triggers and functions, so they apply to every client.
- **Keys:** the app contains only the Supabase publishable key, which is safe to ship. The service-role key is used only inside Edge Functions and is never committed.
- **Audit and monitoring:** changes are logged automatically, and sign-ins (including failed attempts) are recorded for the Registrar to review.

## Setup

### Prerequisites

- Node.js 18 or newer
- Git
- Android Studio with an Android SDK and NDK (27.1.12297006)
- A Supabase project

### 1. Clone and install

```bash
git clone https://github.com/Sawaira-Waheed/SmartSched-AI.git
cd SmartSched-AI
npm install
```

### 2. Android SDK path

Create `android/local.properties` (this file is not committed). Replace the path with your SDK location:

```properties
sdk.dir=C\:\\Android
```

### 3. Connect to Supabase

Set the project URL and publishable key in `src/lib/supabase.js`:

```javascript
const SUPABASE_URL = 'https://<your-project-ref>.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = '<your-publishable-key>';
```

Use the base URL only, without `/rest/v1/`.

### 4. Create the database

Run the SQL for tables, policies, functions, and triggers in the Supabase SQL Editor. The project was built in stages; the order is:

1. Core tables: departments, profiles, faculty, courses, sections, rooms, timetable, availability
2. Row Level Security policies for each table
3. Notifications, read receipts, and audit log tables and triggers
4. Clash and room guard trigger
5. Login history, devices, and their functions
6. Account statuses and profile functions
7. Notification preferences
8. Timetable status and the submit, publish, and return functions
9. Room-department guard
10. AI suggestion function (`suggest_slots`)

### 5. Deploy the Edge Functions

In the Supabase dashboard, create two functions and paste the code from `supabase/functions/`:

- `create-account`
- `manage-account`

Both must be deployed and show **Active**.

### 6. Set up email for password reset

In **Authentication → SMTP Settings**, configure the sender. For testing, Gmail works using an App Password. In **Authentication → Email Templates → Reset password**, the body must include `{{ .Token }}` so the email shows a 6-digit code. Set **Email OTP Length** to `6`.

### 7. Create the first Registrar

Open the app and tap **Set up the Registrar** (available only before a Registrar exists). Enter a name, email, and password. The account is created with the Registrar role.

### 8. Run the app

Start Metro in one terminal:

```bash
npx react-native start --reset-cache
```

In another terminal, with the phone connected and USB debugging enabled:

```bash
npx react-native run-android
```

## Building an installable APK

```bash
cd android
./gradlew clean
./gradlew assembleRelease
```

Output: `android/app/build/outputs/apk/release/app-release.apk`

The current release build is signed with the project's debug key, which is fine for installing on your own devices and for university testing. For Play Store publishing, create a private release key and keep it out of Git.

## Installing on a phone

1. Copy `app-release.apk` to the phone (Drive, WhatsApp, or USB).
2. Open the file and allow installs from that app if asked.
3. Tap **Install**, then **Open**.

Or over USB:

```bash
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

## First-time data entry

1. Sign in as the Registrar.
2. **Departments:** add each department.
3. **Accounts:** add HOD and Faculty accounts, with their department.
4. **Courses, Sections, Rooms:** add them per department. Room type and capacity must suit the courses and sections.
5. **Timetable or AI Scheduling:** create classes (they start as drafts).
6. HOD **submits** the schedule, then the Registrar **publishes** it.

## Known limitations

- **Single university:** one Supabase project serves one university. Multi-university support needs a separate database per university or a `university_id` on every table.
- **Email:** password reset uses SMTP. Gmail has daily limits, so a transactional provider is recommended before wide use.
- **Android only:** the app is built for Android; iOS is not configured.
- **Offline use:** the app needs internet access to read and write data.
- **Registrar creation:** further Registrars can only be created in the Supabase dashboard, since the first-run setup closes after one Registrar exists.

## Roadmap

- Transactional email provider for password reset
- Multi-university support
- Release signing key and Play Store listing
- Timetable generation for a full week, not only single classes
- Dashboard suggestion cards based on AI results

## Contributing

1. Pull the latest changes: `git pull origin main`
2. Create or update a screen or feature in its own commit.
3. Push and open a pull request if working on a branch.

Keep secrets out of Git: never commit the service-role key, release keystores, or `local.properties`.

## License
For the Learning Purpose
## Authors

- Sawaira Waheed
- Tehreem Fatima
- Zakia Hameed