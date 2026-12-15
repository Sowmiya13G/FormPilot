# FormPilot — The Registration Hub

An enterprise-grade registration management platform built with Next.js App Router, React 19, TypeScript, Tailwind CSS v4, and MongoDB + Mongoose.

FormPilot powers event registration workflows, dynamic form authoring with complex conditional visibility logic, standalone single-file HTML compilation, automated ticket calculations, and deep Google Workspace integrations (Google Drive, Google Sheets, and Gmail).

---

## Key Features

1. **Visual Form Template Builder**:
   - Drag-and-drop / click-to-add canvas with 15 standard field components.
   - Comprehensive conditional visibility engine (show/hide, case-insensitive equals, notEquals, isEmpty, isNotEmpty, numerical comparisons, `all` / `any` matching).
   - Theme and brand configurator (custom primary color, banner image, logo).
   - Live interactive dynamic form previewer.

2. **Standalone HTML Exporter**:
   - One-click compilation of event templates into standalone single-file `.html` documents.
   - Embedded responsive CSS and vanilla JS runtime (<100 KB) with **zero CDN dependencies** and **zero leaked secrets**.
   - Embeddable in any client website via standard iframe or hosted statically on Apache/Nginx/S3/Netlify.

3. **Public Ingestion API & Idempotency**:
   - Resilient ingestion endpoint `POST /api/public/registrations` supporting `multipart/form-data` and JSON.
   - Client UUIDv4 idempotency keys prevent duplicate registrations from network retries.
   - **Strict Server Recalculation**: Server recalculates adult, spouse, and kid tickets, overriding any client-submitted totals.
   - Indian mobile validation (`^[6-9]\d{9}$`), repeatable kids block (strict maximum of 3 children, ages 0–17, tracking >75 cm and <75 cm eligibility).

4. **Secure Google Drive Storage**:
   - Automatic creation or assignment of dedicated event folders in Google Drive.
   - Private document storage for employee and spouse ID cards.
   - Secure authenticated streaming proxy `GET /api/registrations/:id/files/:fileId`.

5. **Google Sheets Synchronization & Dynamic Mapping**:
   - Header matching by column name (never relies on fixed column positions).
   - Auto-appends missing headers to the right-hand end of Row 1.
   - Formula injection sanitization prepending single apostrophes for values starting with `=`, `+`, `-`, or `@`.

6. **Email Campaign Composer & Gmail API Integration**:
   - Send event invitations and registration reminders directly through authorized Gmail accounts.
   - Clickable banner images with fallback text and CTA buttons.
   - Individual recipient sending loops (no recipient sees other attendees' email addresses).

7. **Security & Role-Based Access Control**:
   - AES-256-GCM token encryption at rest.
   - In-memory IP rate limiting (30 requests/minute/IP).
   - CORS origin domain whitelisting.
   - Audit trail of all administrative actions.

---

## Tech Stack
- **Framework**: Next.js 16 (App Router with Turbopack)
- **Frontend**: React 19, Tailwind CSS v4, Lucide React
- **Database**: MongoDB with Mongoose (Strictly no PostgreSQL / Prisma)
- **Authentication**: Auth.js / NextAuth v5
- **Integrations**: Google APIs (`googleapis`) for Google Drive, Sheets, and Gmail
- **Testing**: Vitest, `@vitejs/plugin-react`

---

## Getting Started

### 1. Prerequisites
- Node.js 20+
- MongoDB instance running locally on `mongodb://localhost:27017` or MongoDB Atlas URI

### 2. Environment Configuration
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
Fill in your `MONGODB_URI`, `AUTH_SECRET`, and optional Google Workspace credentials.

### 3. Install Dependencies
```bash
npm install
```

### 4. Database Seeders
Seed initial administrators:
```bash
npm run seed:admins
```
Seed the reference Wonderla BANDHAN 13.2 master template:
```bash
npm run seed:wonderla
```

### 5. Start Development Server
```bash
npm run dev
```
Navigate to `http://localhost:3000`. In development mode, the app boots directly to `/dashboard` with full administrator privileges.

---

## Connecting Gmail (`sowmiyag13.doodleblue@gmail.com`)

To send client emails directly from FormPilot (and have them appear in your Gmail **Sent** folder):

1. **Create OAuth Credentials in Google Cloud Console**:
   - Go to [Google Cloud Console](https://console.cloud.google.com/) and select or create a project.
   - Enable **Gmail API** (and **Google Drive API** / **Google Sheets API** if needed) under **APIs & Services → Library**.
   - Go to **APIs & Services → OAuth consent screen**:
     - Choose **External** (or **Internal**), fill in the app name, and add `sowmiyag13.doodleblue@gmail.com` under **Test users** (if in Testing mode).
   - Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
     - Application type: **Web application**.
     - Under **Authorized redirect URIs**, add:
       `http://localhost:3000/api/integrations/google/callback`
     - Copy the generated **Client ID** and **Client Secret**.
2. **Add Credentials to `.env.local`**:
   ```env
   GOOGLE_CLIENT_ID="your-client-id.apps.googleusercontent.com"
   GOOGLE_CLIENT_SECRET="your-client-secret"
   GOOGLE_REDIRECT_URI="http://localhost:3000/api/integrations/google/callback"
   ```
   Restart the dev server (`npm run dev`).
3. **Connect Gmail in FormPilot**:
   - Open **Settings** (`/settings`) in the FormPilot sidebar.
   - Click **Connect Google Workspace** and sign in with `sowmiyag13.doodleblue@gmail.com`, granting the requested Gmail send permission.
   - Once connected, the **Send Email** page (`/send-email`) will show **Synced with Gmail Sent**, and every email sent from FormPilot will be delivered via `sowmiyag13.doodleblue@gmail.com` and appear in your Gmail **Sent** folder.

---

## Testing & Quality Verification

Run unit & integration test suites:
```bash
npm run test
```

Run ESLint checks:
```bash
npm run lint
```

Build production bundle with Turbopack:
```bash
npm run build
```

---

## License
Proprietary & Confidential &bull; Wonderla Holidays Ltd. & FormPilot Team.
