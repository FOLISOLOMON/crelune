/**
 * CRELUNE — Owner Dashboard Aggregation Service
 *
 * Supplies live organisation-scoped counts and upcoming birthday / design job /
 * notification summaries for the Dashboard without altering scheduled reminder state
 * implicitly during page render.
 */

import { checkDatabaseConnection, prisma } from '@crelune/database';
import type {
  BirthdayCalendarMemberItem,
  BirthdayOverviewCounts,
  DesignJobSummary,
  EventSummary,
  FlyerGalleryItem,
  NotificationItem,
} from '@crelune/shared';
import { getBirthdayOverview } from '@/lib/birthdays/birthday-overview-service';
import { listFlyerGallery } from '@/lib/designs/design-export-service';
import { listDesignJobs } from '@/lib/designs/design-job-service';
import { listEvents } from '@/lib/events/event-service';
import { listOwnerNotifications } from '@/lib/notifications/notification-service';

export interface DashboardSnapshot {
  activeMembersCount: number;
  birthdayCounts: BirthdayOverviewCounts;
  upcomingBirthdays: BirthdayCalendarMemberItem[];
  unreadNotificationsCount: number;
  recentNotifications: NotificationItem[];
  activeDesignJobsCount: number;
  awaitingReviewCount: number;
  recentDesignJobs: DesignJobSummary[];
  upcomingEventsCount: number;
  upcomingEvents: EventSummary[];
  finishedFlyersCount: number;
  recentFlyers: FlyerGalleryItem[];
  dbHealth: {
    connected: boolean;
    latencyMs?: number;
  };
}

export async function getDashboardSnapshot(
  organisationId: string,
  ownerUserId: string
): Promise<DashboardSnapshot> {
  // Batch in two bounded waves to avoid saturating Neon's serverless pooler
  const [activeMembersCount, birthdayOverview] = await Promise.all([
    prisma.member.count({
      where: {
        organisationId,
        archivedAt: null,
      },
    }),
    getBirthdayOverview(organisationId, ownerUserId, {
      prepStatus: 'ALL',
    }),
  ]);

  const [notificationData, designData, eventData, galleryData, dbHealth] =
    await Promise.all([
      listOwnerNotifications(
        { userId: ownerUserId, organisationId },
        { unreadOnly: false, page: 1, limit: 4 }
      ),
      listDesignJobs(organisationId, {
        status: 'active',
        category: 'ALL',
        priority: 'ALL',
        page: 1,
        limit: 5,
      }),
      listEvents(organisationId, ownerUserId, {
        status: 'active',
        category: 'ALL',
        scope: 'upcoming',
        includeArchived: false,
        page: 1,
        limit: 5,
      }),
      listFlyerGallery(organisationId, {
        category: 'ALL',
        approval: 'all',
        page: 1,
        limit: 4,
      }),
      checkDatabaseConnection(),
    ]);

  return {
    activeMembersCount,
    birthdayCounts: birthdayOverview.counts,
    upcomingBirthdays: birthdayOverview.upcoming.slice(0, 5),
    unreadNotificationsCount: notificationData.unreadCount,
    recentNotifications: notificationData.notifications,
    activeDesignJobsCount: designData.pagination.total,
    awaitingReviewCount: designData.statusCounts.AWAITING_REVIEW,
    recentDesignJobs: designData.jobs,
    upcomingEventsCount: eventData.pagination.total,
    upcomingEvents: eventData.events,
    finishedFlyersCount: galleryData.pagination.total,
    recentFlyers: galleryData.items,
    dbHealth,
  };
}
