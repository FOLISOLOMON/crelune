import React from 'react';
import { notFound, redirect } from 'next/navigation';
import { SessionRevokedNotice } from '@/components/auth/SessionRevokedNotice';
import { EventDetailClient } from '@/components/events/EventDetailClient';
import { resolveAuthenticatedOwner } from '@/lib/auth/owner-guard';
import { EventNotFoundError, getEventDetail } from '@/lib/events/event-service';

export const dynamic = 'force-dynamic';

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await resolveAuthenticatedOwner();

  if (auth.status === 'unauthenticated') {
    redirect('/login');
  }

  if (auth.status === 'revoked') {
    return <SessionRevokedNotice />;
  }

  const { id } = await params;

  try {
    const event = await getEventDetail(
      auth.owner.profile.organisationId,
      auth.owner.profile.id,
      id
    );
    return <EventDetailClient initialEvent={event} />;
  } catch (err) {
    if (err instanceof EventNotFoundError) {
      notFound();
    }
    throw err;
  }
}
