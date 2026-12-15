# Connecting Gmail (`sowmiyag13.doodleblue@gmail.com`) & Using Client Email Groups

Follow these steps to connect your Gmail account (`sowmiyag13.doodleblue@gmail.com`) to FormPilot so that emails composed in **Send Email** are delivered via Gmail API, appear in your Gmail **Sent** folder, and use your saved client **To / CC** groups and email signature.

---

## 1. Create OAuth Credentials in Google Cloud Console

1. Open [Google Cloud Console](https://console.cloud.google.com/) and sign in.
2. Select an existing project or click **New Project** to create one (e.g., `FormPilot Mailer`).
3. **Enable Required APIs**:
   - In the left menu, go to **APIs & Services → Library**.
   - Search for **Gmail API** and click **Enable**.
   - *(Optional)* If you also use Google Drive / Google Sheets sync in FormPilot, search for and enable **Google Drive API** and **Google Sheets API**.
4. **Configure the OAuth Consent Screen**:
   - Go to **APIs & Services → OAuth consent screen**.
   - Choose **External** (or **Internal** if using a Google Workspace organization) and click **Create**.
   - Fill in the required **App name** (e.g., `FormPilot`), **User support email** (`sowmiyag13.doodleblue@gmail.com`), and **Developer contact information** (`sowmiyag13.doodleblue@gmail.com`).
   - On the **Scopes** step, add:
     - `https://www.googleapis.com/auth/gmail.send`
     - `https://www.googleapis.com/auth/userinfo.email`
     - `https://www.googleapis.com/auth/userinfo.profile`
     - *(Optional)* `https://www.googleapis.com/auth/drive.file` and `https://www.googleapis.com/auth/spreadsheets`
   - On the **Test users** step (required while the app is in **Testing** mode), click **+ Add Users** and add `sowmiyag13.doodleblue@gmail.com`.
   - Save and continue.
5. **Create the OAuth Client ID**:
   - Go to **APIs & Services → Credentials**.
   - Click **+ Create Credentials → OAuth client ID**.
   - Set **Application type** to **Web application**.
   - Under **Authorized JavaScript origins**, add:
     - `http://localhost:3000`
   - Under **Authorized redirect URIs**, add:
     - `http://localhost:3000/api/integrations/google/callback`
     - *(For production, also add `https://your-domain.com/api/integrations/google/callback`.)*
   - Click **Create** and copy the generated **Client ID** and **Client Secret**.

---

## 2. Add Credentials to `.env.local`

Open `/Userdisk/PROJECT/FormPilot/.env.local` and set:

```env
GOOGLE_CLIENT_ID="your-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="your-client-secret"
GOOGLE_REDIRECT_URI="http://localhost:3000/api/integrations/google/callback"
```

After saving `.env.local`, restart the Next.js development server so the new environment variables are loaded:

```bash
npm run dev
```

---

## 3. Connect Gmail in FormPilot

1. Open FormPilot in your browser (`http://localhost:3000`).
2. Click **Settings** in the left sidebar (`/settings`).
3. Under **Google Workspace Integration**, click **Connect Google Workspace**.
4. Sign in with `sowmiyag13.doodleblue@gmail.com` and grant the requested permissions (including **Send email on your behalf**).
5. You will be redirected back to FormPilot with status **Connected**.
6. Open **Send Email** (`/send-email`) — the top banner will show **Synced with Gmail Sent** for `sowmiyag13.doodleblue@gmail.com`.

---

## 4. Using Client Email Groups & Signature

1. **Manage Client To & CC Groups (`/email-groups`)**:
   - Open **Email Groups** in the left sidebar.
   - Click **Create Email Group**, enter the **Client Name**, **To Emails**, and **CC Emails**, and save.
   - Click **Send Email** on any client group to open the composer with its **To** and **CC** recipients pre-filled.
2. **Save Your Gmail Signature (`/send-email`)**:
   - Every email sent from FormPilot will include your signature as-is and appear in `sowmiyag13.doodleblue@gmail.com`'s Gmail **Sent** folder   - Copy your signature directly from Gmail and paste it into the **Email Signature (Preserved As-Is)** box in **Send Email**, then click **Save Signature**.
 as well as FormPilot's **Sent Email History**.
