'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  MapPin,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  DESIGN_JOB_STATUS_LABELS,
  EVENT_CATEGORY_LABELS,
  EVENT_MATERIAL_STATUSES,
  EVENT_MATERIAL_STATUS_LABELS,
  EVENT_MATERIAL_TYPES,
  EVENT_MATERIAL_TYPE_LABELS,
  EVENT_STATUS_LABELS,
  type EventDetail,
  type EventMaterialItem,
  type EventMaterialStatus,
  type EventMaterialType,
} from '@crelune/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Header,
  Input,
} from '@crelune/ui';
import { EventFormModal } from '@/components/events/EventFormModal';
import {
  formatEventCountdown,
  formatEventDateRange,
  getEventMaterialStatusBadgeVariant,
  getEventStatusBadgeVariant,
} from '@/components/events/event-ui-utils';
import {
  formatCivilIsoDisplay,
  getDesignStatusBadgeVariant,
} from '@/lib/designs/design-form-utils';

export interface EventDetailClientProps {
  initialEvent: EventDetail;
}

export function EventDetailClient({ initialEvent }: EventDetailClientProps) {
  const [event, setEvent] = useState<EventDetail>(initialEvent);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  // Add Material form state
  const [newMatTitle, setNewMatTitle] = useState('');
  const [newMatType, setNewMatType] =
    useState<EventMaterialType>('PROGRAMME_FLYER');
  const [newMatDueDate, setNewMatDueDate] = useState('');
  const [newMatNotes, setNewMatNotes] = useState('');
  const [addingMaterial, setAddingMaterial] = useState(false);

  const refreshDetail = async () => {
    const res = await fetch(`/api/events/${event.id}`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { event?: EventDetail };
      if (data.event) setEvent(data.event);
    }
  };

  const handleStatusUpdate = async (nextStatus: 'IN_PROGRESS' | 'COMPLETED') => {
    setBusyAction(nextStatus);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        event?: EventDetail;
        error?: string;
      };
      if (!res.ok || !body.event) {
        setFeedbackError(body.error ?? 'Failed to update event status.');
        return;
      }
      setEvent(body.event);
      setFeedbackSuccess(
        `Event marked as ${EVENT_STATUS_LABELS[body.event.status]}.`
      );
    } catch {
      setFeedbackError('Network error updating event status.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleArchiveToggle = async () => {
    const action = event.isActive ? 'archive' : 'restore';
    setBusyAction(action);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const res = await fetch(`/api/events/${event.id}/${action}`, {
        method: 'POST',
      });
      const body = (await res.json().catch(() => ({}))) as {
        event?: EventDetail;
        error?: string;
      };
      if (!res.ok || !body.event) {
        setFeedbackError(body.error ?? `Failed to ${action} event.`);
        return;
      }
      setEvent(body.event);
      setFeedbackSuccess(
        action === 'archive' ? 'Event archived.' : 'Event restored to active schedule.'
      );
    } catch {
      setFeedbackError(`Network error trying to ${action} event.`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMatTitle.trim() || addingMaterial) return;
    setAddingMaterial(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);

    try {
      const res = await fetch(`/api/events/${event.id}/materials`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newMatTitle.trim(),
          materialType: newMatType,
          dueDate: newMatDueDate.trim() || null,
          notes: newMatNotes.trim() || null,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        material?: EventMaterialItem;
        error?: string;
      };
      if (!res.ok || !body.material) {
        setFeedbackError(body.error ?? 'Unable to add material item.');
        return;
      }
      setNewMatTitle('');
      setNewMatDueDate('');
      setNewMatNotes('');
      await refreshDetail();
      setFeedbackSuccess(`Added "${body.material.title}" to programme checklist.`);
    } catch {
      setFeedbackError('Network error adding programme material.');
    } finally {
      setAddingMaterial(false);
    }
  };

  const handleUpdateMaterialStatus = async (
    material: EventMaterialItem,
    nextStatus: EventMaterialStatus
  ) => {
    setBusyAction(`mat-${material.id}`);
    setFeedbackError(null);
    try {
      const res = await fetch(
        `/api/events/${event.id}/materials/${material.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedbackError(body.error ?? 'Failed to update material status.');
        return;
      }
      await refreshDetail();
    } catch {
      setFeedbackError('Network error updating material status.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateLinkedDesign = async (material: EventMaterialItem) => {
    setBusyAction(`design-${material.id}`);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const res = await fetch(
        `/api/events/${event.id}/materials/${material.id}/create-design`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ priority: 'NORMAL' }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as {
        designJobId?: string;
        error?: string;
      };
      if (!res.ok || !body.designJobId) {
        setFeedbackError(body.error ?? 'Failed to create linked design job.');
        return;
      }
      await refreshDetail();
      setFeedbackSuccess(
        `Created Design Job for "${material.title}". Readiness now tracks its workflow.`
      );
    } catch {
      setFeedbackError('Network error creating linked design job.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteMaterial = async (material: EventMaterialItem) => {
    setBusyAction(`del-${material.id}`);
    setFeedbackError(null);
    try {
      const res = await fetch(
        `/api/events/${event.id}/materials/${material.id}`,
        { method: 'DELETE' }
      );
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedbackError(body.error ?? 'Failed to remove material.');
        return;
      }
      await refreshDetail();
    } catch {
      setFeedbackError('Network error deleting material item.');
    } finally {
      setBusyAction(null);
    }
  };

  const countdown = formatEventCountdown(event.daysUntil);
  const readyTotal =
    event.materialsProgress.readyCount + event.materialsProgress.publishedCount;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77727F] hover:text-[#6541A5]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Events &amp; Programmes</span>
        </Link>
      </div>

      <Header
        title={event.title}
        description={`${EVENT_CATEGORY_LABELS[event.category]} · ${formatEventDateRange(
          event.startDate,
          event.endDate,
          event.startTime
        )}${countdown ? ` (${countdown})` : ''}`}
        badge={
          <div className="flex items-center gap-1.5">
            <Badge variant={getEventStatusBadgeVariant(event.status)} size="md">
              {EVENT_STATUS_LABELS[event.status]}
            </Badge>
            {!event.isActive && (
              <Badge variant="error" size="md">
                Archived
              </Badge>
            )}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {event.isActive && event.status === 'UPCOMING' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={busyAction === 'IN_PROGRESS'}
                onClick={() => handleStatusUpdate('IN_PROGRESS')}
              >
                Start Programme
              </Button>
            )}
            {event.isActive && event.status !== 'COMPLETED' && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                isLoading={busyAction === 'COMPLETED'}
                onClick={() => handleStatusUpdate('COMPLETED')}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Mark Completed</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditModalOpen(true)}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Event</span>
            </Button>
            <Button
              type="button"
              variant={event.isActive ? 'ghost' : 'primary'}
              size="sm"
              isLoading={busyAction === 'archive' || busyAction === 'restore'}
              onClick={handleArchiveToggle}
            >
              {event.isActive ? (
                <>
                  <Archive className="w-3.5 h-3.5" />
                  <span>Archive</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore</span>
                </>
              )}
            </Button>
          </div>
        }
      />

      {feedbackSuccess && (
        <div
          role="status"
          className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2.5 text-xs text-[#166534]"
        >
          {feedbackSuccess}
        </div>
      )}

      {feedbackError && (
        <div
          role="alert"
          className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#991B1B]"
        >
          {feedbackError}
        </div>
      )}

      {/* Overview Details */}
      <Card>
        <CardHeader>
          <CardTitle>Programme Overview</CardTitle>
          <CardDescription>
            Schedule details, location, theme, and creative notes
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="flex items-start gap-2">
              <Calendar className="w-4 h-4 text-[#6541A5] mt-0.5" />
              <div>
                <p className="text-xs font-medium text-[#77727F]">Schedule</p>
                <p className="text-[#24212B]">
                  {formatEventDateRange(
                    event.startDate,
                    event.endDate,
                    event.startTime
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#6541A5] mt-0.5" />
              <div>
                <p className="text-xs font-medium text-[#77727F]">Location</p>
                <p className="text-[#24212B]">
                  {event.location ?? 'No location specified'}
                </p>
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-[#77727F]">Theme</p>
              <p className="text-[#24212B]">{event.theme ?? '—'}</p>
            </div>
          </div>

          {event.description && (
            <div className="border-t border-[#E8E5ED] pt-3">
              <p className="text-xs font-medium text-[#77727F]">Description</p>
              <p className="mt-1 text-sm text-[#24212B] whitespace-pre-line">
                {event.description}
              </p>
            </div>
          )}

          {event.notes && (
            <div className="border-t border-[#E8E5ED] pt-3">
              <p className="text-xs font-medium text-[#77727F]">
                Creative &amp; Media Notes
              </p>
              <p className="mt-1 text-sm text-[#24212B] whitespace-pre-line">
                {event.notes}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Programme Materials Checklist */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Programme Materials Checklist</CardTitle>
            <CardDescription>
              Linked design jobs mark items Ready upon Approval/Export while keeping Published explicit.
            </CardDescription>
          </div>
          <Badge
            variant={event.materialsProgress.allActiveReady ? 'success' : 'primary'}
            size="md"
          >
            {event.materialsProgress.activeCount > 0
              ? `${readyTotal} / ${event.materialsProgress.activeCount} Ready`
              : 'No items'}
          </Badge>
        </CardHeader>

        <CardContent className="space-y-5">
          {event.isActive && (
            <form
              onSubmit={handleAddMaterial}
              className="rounded-xl border border-[#E8E5ED] bg-[#F8F7FA] p-4 space-y-3"
            >
              <p className="text-xs font-semibold text-[#24212B]">
                Add Required Deliverable
              </p>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <Input
                  aria-label="Material title"
                  required
                  value={newMatTitle}
                  onChange={(e) => setNewMatTitle(e.target.value)}
                  placeholder="e.g. Main Invitation Flyer"
                  className="md:col-span-2"
                />
                <select
                  aria-label="Material type"
                  value={newMatType}
                  onChange={(e) =>
                    setNewMatType(e.target.value as EventMaterialType)
                  }
                  className="rounded-lg border border-[#E8E5ED] bg-white px-3 py-2 text-xs text-[#24212B] focus:outline-none focus:ring-2 focus:ring-[#6541A5]"
                >
                  {EVENT_MATERIAL_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {EVENT_MATERIAL_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
                <Input
                  aria-label="Material due date"
                  type="date"
                  value={newMatDueDate}
                  onChange={(e) => setNewMatDueDate(e.target.value)}
                />
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <Input
                  aria-label="Material notes"
                  value={newMatNotes}
                  onChange={(e) => setNewMatNotes(e.target.value)}
                  placeholder="Optional dimensions, copy, or screen size notes..."
                  className="flex-1"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={addingMaterial}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Material</span>
                </Button>
              </div>
            </form>
          )}

          {event.materials.length === 0 ? (
            <p className="text-xs text-[#77727F]">
              No materials added yet. Add flyers, announcement slides, or projection assets above.
            </p>
          ) : (
            <ul className="divide-y divide-[#E8E5ED]">
              {event.materials.map((mat) => (
                <li
                  key={mat.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-[#24212B]">
                        {mat.title}
                      </span>
                      <Badge variant="default" size="sm">
                        {EVENT_MATERIAL_TYPE_LABELS[mat.materialType]}
                      </Badge>
                      <Badge
                        variant={getEventMaterialStatusBadgeVariant(
                          mat.effectiveStatus
                        )}
                        size="sm"
                      >
                        {EVENT_MATERIAL_STATUS_LABELS[mat.effectiveStatus]}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#77727F]">
                      {mat.dueDate
                        ? `Due ${formatCivilIsoDisplay(mat.dueDate)}`
                        : 'Uses event schedule'}
                      {mat.notes ? ` · ${mat.notes}` : ''}
                    </p>
                    {mat.designJob && (
                      <p className="text-xs text-[#6541A5]">
                        Linked Design Job:{' '}
                        <Link
                          href={`/designs/${mat.designJob.id}`}
                          className="font-semibold underline"
                        >
                          {mat.designJob.title}
                        </Link>{' '}
                        ({DESIGN_JOB_STATUS_LABELS[mat.designJob.status]})
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!mat.designJob ? (
                      <>
                        <select
                          aria-label={`Status for ${mat.title}`}
                          value={mat.status}
                          disabled={busyAction === `mat-${mat.id}`}
                          onChange={(e) =>
                            handleUpdateMaterialStatus(
                              mat,
                              e.target.value as EventMaterialStatus
                            )
                          }
                          className="rounded-lg border border-[#E8E5ED] bg-white px-2.5 py-1.5 text-xs text-[#24212B]"
                        >
                          {EVENT_MATERIAL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {EVENT_MATERIAL_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                        {event.isActive && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            isLoading={busyAction === `design-${mat.id}`}
                            onClick={() => handleCreateLinkedDesign(mat)}
                          >
                            <Palette className="w-3.5 h-3.5" />
                            <span>Create Design Job</span>
                          </Button>
                        )}
                      </>
                    ) : (
                      <Link
                        href={`/designs/${mat.designJob.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E8E5ED] bg-white px-3 py-1.5 text-xs font-medium text-[#24212B] hover:border-[#6541A5] hover:text-[#6541A5]"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        <span>Open Design</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove ${mat.title}`}
                      disabled={busyAction === `del-${mat.id}`}
                      onClick={() => handleDeleteMaterial(mat)}
                      className="rounded-lg p-1.5 text-[#77727F] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Linked Design Jobs */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Linked Design Jobs</CardTitle>
            <CardDescription>
              All creative requests associated with this church programme
            </CardDescription>
          </div>
          <Link
            href="/designs"
            className="text-xs font-medium text-[#6541A5] hover:underline"
          >
            Design Queue
          </Link>
        </CardHeader>
        <CardContent>
          {event.designJobs.length === 0 ? (
            <p className="text-xs text-[#77727F]">
              No linked design jobs yet. Use &ldquo;Create Design Job&rdquo; on any checklist item above.
            </p>
          ) : (
            <ul className="divide-y divide-[#E8E5ED]">
              {event.designJobs.map((job) => (
                <li
                  key={job.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div>
                    <Link
                      href={`/designs/${job.id}`}
                      className="text-sm font-medium text-[#24212B] hover:text-[#6541A5]"
                    >
                      {job.title}
                    </Link>
                    <p className="text-xs text-[#77727F]">
                      Due {formatCivilIsoDisplay(job.dueDate)}
                    </p>
                  </div>
                  <Badge
                    variant={getDesignStatusBadgeVariant(job.status)}
                    size="sm"
                  >
                    {DESIGN_JOB_STATUS_LABELS[job.status]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <EventFormModal
        open={editModalOpen}
        mode="edit"
        initialEvent={event}
        onClose={() => setEditModalOpen(false)}
        onSuccess={(updated) => setEvent(updated)}
      />
    </div>
  );
}
