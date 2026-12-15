import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongoose';
import Registration from '@/models/Registration';
import RegistrationTemplate from '@/models/RegistrationTemplate';
import { handleAuthError } from '@/lib/auth/permissions';
import { requireOrgContext, requireOrgEditor, withOrgScope } from '@/lib/org/context';
import { parseScannedQrInput } from '@/lib/qr';
import { markAttendanceInSheet } from '@/lib/google/sheets';
import { safeGoogleErrorMessage } from '@/lib/google/errors';
import { logAudit } from '@/lib/audit';
import { IRegistrationTemplate } from '@/types';

export async function GET() {
  try {
    const { orgId, isDefaultOrg } = await requireOrgContext();
    await connectDB();

    const checkIns = await Registration.find(
      withOrgScope({ attendanceStatus: 'CHECKED_IN' }, orgId, isDefaultOrg)
    )
      .sort({ checkedInAt: -1 })
      .limit(30)
      .lean();

    return NextResponse.json({ success: true, checkIns });
  } catch (error) {
    return handleAuthError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, orgId, isDefaultOrg } = await requireOrgEditor();
    const body = await request.json();
    const rawCode = typeof body.code === 'string' ? body.code : '';

    const { qrCode, registrationId } = parseScannedQrInput(rawCode);
    if (!qrCode && !registrationId) {
      return NextResponse.json(
        { error: 'Please scan or enter a valid QR code or Registration ID.' },
        { status: 400 }
      );
    }

    await connectDB();

    const orFilters: Array<Record<string, unknown>> = [];
    if (qrCode) orFilters.push({ qrCode });
    if (registrationId) orFilters.push({ registrationId });

    const registration = await Registration.findOne(
      withOrgScope({ $or: orFilters }, orgId, isDefaultOrg)
    );

    if (!registration) {
      const searched = qrCode || registrationId || rawCode.trim();
      return NextResponse.json(
        { error: `No matching registration found in this database for "${searched}".` },
        { status: 404 }
      );
    }

    if (registration.attendanceStatus === 'CHECKED_IN') {
      return NextResponse.json({
        success: true,
        alreadyCheckedIn: true,
        message: 'Attendee is already checked in.',
        registration: JSON.parse(JSON.stringify(registration)),
      });
    }

    registration.attendanceStatus = 'CHECKED_IN';
    registration.checkedInAt = new Date();
    registration.checkedInBy = user.email;

    let sheetSynced = false;
    let sheetSyncMessage: string | undefined;

    const templateDoc = await RegistrationTemplate.findById(registration.templateId).lean();
    if (templateDoc) {
      try {
        const typedTemplate: IRegistrationTemplate = JSON.parse(JSON.stringify(templateDoc));
        const sheetRes = await markAttendanceInSheet(typedTemplate, registration, orgId);
        sheetSynced = sheetRes.success;
        sheetSyncMessage = sheetRes.reason;
      } catch (err) {
        const errMsg = safeGoogleErrorMessage(err, 'Google Sheets attendance update failed');
        sheetSyncMessage = errMsg;
        registration.integrationErrors.push({
          service: 'SHEETS',
          error: errMsg,
          timestamp: new Date(),
        });
      }
    }

    await registration.save();

    await logAudit({
      orgId,
      actor: user.email,
      action: 'ATTENDANCE_MARKED',
      resourceType: 'Registration',
      resourceId: registration._id.toString(),
      afterSummary: {
        registrationId: registration.registrationId,
        qrCode: registration.qrCode,
        attendanceStatus: registration.attendanceStatus,
        sheetSynced,
      },
    });

    return NextResponse.json({
      success: true,
      alreadyCheckedIn: false,
      sheetSynced,
      sheetSyncMessage,
      message: 'Attendance marked successfully.',
      registration: JSON.parse(JSON.stringify(registration)),
    });
  } catch (error) {
    return handleAuthError(error);
  }
}
