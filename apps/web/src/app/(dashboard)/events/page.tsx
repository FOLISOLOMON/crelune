import React from 'react';
import { redirect } from 'next/navigation';
import { SessionRevokedNotice } from '@/components/auth/SessionRevokedNotice';
import { EventsWorkspaceClient } from '@/components/events/EventsWorkspaceClient';
import { resolveAuthenticatedOwner } from '@/lib/auth/owner-guard';
import { listEvents } from '@/lib/events/event-service';

export const dynamic = 'force-dynamic';

export default async function EventsPage() {
  const auth = await resolveAuthenticatedOwner();

  if (auth.status === 'unauthenticated') {
    redirect('/login');
  }

  if (auth.status === 'revoked') {
    return <SessionRevokedNotice />;
  }

  const initialData = await listEvents(
    auth.owner.profile.organisationId,
    auth.owner.profile.id,
    {
      status: 'active',
      category: 'ALL',
      scope: 'upcoming',
      includeArchived: false,
      page: 1,
      limit: 25,
    }
  );

  return <EventsWorkspaceClient initialData={initialData} />;
}
