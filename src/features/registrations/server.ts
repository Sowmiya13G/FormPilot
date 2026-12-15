import connectDB from '@/lib/db/mongoose';
import Registration from '@/models/Registration';
import RegistrationTemplate from '@/models/RegistrationTemplate';
import { requireOrgContext, withOrgScope } from '@/lib/org/context';
import { cleanupExpiredEvents } from '@/lib/cleanup/expired-events';
import { IRegistrationEventSummary } from '@/types';

export interface RegistrationsPageData {
  events: IRegistrationEventSummary[];
}

export async function loadRegistrations(): Promise<RegistrationsPageData> {
  const { orgId, isDefaultOrg } = await requireOrgContext();
  await connectDB();
  await cleanupExpiredEvents({ orgId, isDefaultOrg });

  const scope = withOrgScope({}, orgId, isDefaultOrg);

  const [rawTemplates, rawRegistrations] = await Promise.all([
    RegistrationTemplate.find(scope)
      .select('eventName slug status eventDate')
      .lean(),
    Registration.find(scope)
      .select('templateId eventName status ticketSummary createdAt')
      .lean(),
  ]);

  type TemplateRow = (typeof rawTemplates)[number];

  const templatesById = new Map<string, TemplateRow>();
  const templatesByName = new Map<string, TemplateRow>();

  for (const template of rawTemplates) {
    templatesById.set(String(template._id), template);
    templatesByName.set(template.eventName.toLowerCase(), template);
  }

  interface EventGroup {
    key: string;
    template?: TemplateRow;
    eventName: string;
    registrationCount: number;
    pendingCount: number;
    confirmedCount: number;
    rejectedCount: number;
    totalTickets: number;
    latestRegistrationAt: string;
  }

  const groups = new Map<string, EventGroup>();

  for (const registration of rawRegistrations) {
    const template =
      templatesById.get(String(registration.templateId)) ??
      templatesByName.get(registration.eventName.toLowerCase());

    const key = template
      ? String(template._id)
      : String(registration.templateId || registration.eventName);

    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        template,
        eventName: template?.eventName || registration.eventName,
        registrationCount: 0,
        pendingCount: 0,
        confirmedCount: 0,
        rejectedCount: 0,
        totalTickets: 0,
        latestRegistrationAt: new Date(0).toISOString(),
      };
      groups.set(key, group);
    }

    group.registrationCount += 1;
    if (registration.status === 'PENDING') group.pendingCount += 1;
    else if (registration.status === 'CONFIRMED') group.confirmedCount += 1;
    else if (registration.status === 'REJECTED') group.rejectedCount += 1;

    group.totalTickets += registration.ticketSummary?.totalTickets ?? 0;

    const submittedAt = new Date(registration.createdAt);
    if (
      !Number.isNaN(submittedAt.getTime()) &&
      submittedAt.toISOString() > group.latestRegistrationAt
    ) {
      group.latestRegistrationAt = submittedAt.toISOString();
    }
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const events: IRegistrationEventSummary[] = [...groups.values()]
    .filter((group) => group.registrationCount > 0)
    .map((group) => {
      const rawDate = group.template?.eventDate;
      const parsedDate = rawDate ? new Date(rawDate) : undefined;
      const eventDate =
        parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : undefined;

      let isCompleted: boolean;
      if (eventDate) {
        const eventDay = new Date(eventDate);
        eventDay.setHours(0, 0, 0, 0);
        isCompleted = eventDay < startOfToday;
      } else {
        isCompleted = group.template?.status === 'ARCHIVED';
      }

      return {
        key: group.key,
        templateId: group.template ? String(group.template._id) : undefined,
        eventName: group.eventName,
        slug: group.template?.slug,
        eventDate: eventDate?.toISOString(),
        templateStatus: group.template?.status,
        registrationCount: group.registrationCount,
        pendingCount: group.pendingCount,
        confirmedCount: group.confirmedCount,
        rejectedCount: group.rejectedCount,
        totalTickets: group.totalTickets,
        latestRegistrationAt: group.latestRegistrationAt,
        isCompleted,
      };
    });

  return { events };
}
