# Phase 13: QR Generation & Venue Attendance Check-In

## 1. Objectives & Scope
Add QR-based event pass generation and venue attendance scanning across FormPilot:
- Add a **QR generation needed** (`qrGenerationNeeded`) option in the Form Generator (`FormBuilder`).
- When enabled on a template, generate a unique QR code containing the unique pass code and entered attendee details on every registration submission, store it in MongoDB (`Registration`), and display/download the QR pass on the confirmation screen (both Next.js form and standalone HTML export).
- Sync `QR Code`, `Attendance Status`, and `Checked In At` columns to Google Sheets.
- Add a **Scan QR** menu item (`/scan-qr`) in the admin sidebar for venue staff to scan QR passes (via camera or hardware/manual scanner) and mark attendance in both **MongoDB** and **Google Sheets**.

---

## 2. Target File Structure
```text
src/
├── app/
│   ├── (admin)/
│   │   └── scan-qr/
│   │       └── page.tsx                    # Venue QR scanner & check-in feed
│   └── api/
│       ├── public/registrations/route.ts   # Generates unique QR code + payload when enabled
│       └── registrations/scan/route.ts     # POST mark attendance (DB + Sheet), GET recent scans
├── components/
│   ├── dynamic-form/DynamicFormRenderer.tsx # Renders QR Pass & Download button on confirmation
│   ├── form-builder/FormBuilder.tsx        # "QR generation needed" toggle in template metadata
│   └── layout/AdminSidebar.tsx             # "Scan QR" navigation item
├── features/
│   └── scan-qr/ScanQrClient.tsx            # Camera + manual QR scanner UI
├── lib/
│   ├── google/sheets.ts                    # markAttendanceInSheet + QR/Attendance columns
│   ├── html-export/embedded-runtime-js.ts  # Render QR pass on standalone HTML confirmation
│   ├── qr/index.ts                         # Unique QR code, payload builder, QR DataURL, parser
│   └── validations/template.ts             # qrGenerationNeeded field in Zod schema
└── models/
    ├── Registration.ts                     # qrCode, attendanceStatus, checkedInAt, checkedInBy
    └── RegistrationTemplate.ts             # qrGenerationNeeded boolean
```

---

## 3. Acceptance Criteria
- [ ] **QR generation needed** toggle appears in the Form Builder and persists on `RegistrationTemplate`.
- [ ] Submitting a QR-enabled form generates a unique `qrCode`, encodes entered details + unique code into the QR image, stores it in MongoDB, and displays/downloads it on confirmation.
- [ ] New registrations for QR-enabled forms sync `QR Code`, `Attendance Status`, and `Checked In At` to Google Sheets.
- [ ] **Scan QR** menu item opens `/scan-qr` with camera scanning and manual/USB scanner input.
- [ ] Scanning a valid QR marks `attendanceStatus = 'CHECKED_IN'` in MongoDB and updates the matching row in Google Sheets, while preventing duplicate check-ins.
