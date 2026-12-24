'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  EVENT_CATEGORIES,
  EVENT_CATEGORY_LABELS,
  EVENT_STATUSES,
  EVENT_STATUS_LABELS,
  createEventSchema,
  updateEventSchema,
  type EventCategory,
  type EventDetail,
  type EventStatus,
} from '@crelune/shared';
import { Button, Input } from '@crelune/ui';

export interface EventFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialEvent?: EventDetail | null;
  defaultStartDate?: string;
  onClose: () => void;
  onSuccess: (event: EventDetail) => void;
}

export function EventFormModal({
  open,
  mode,
  initialEvent,
  defaultStartDate,
  onClose,
  onSuccess,
}: EventFormModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<EventCategory>('SPECIAL_PROGRAMME');
  const [status, setStatus] = useState<EventStatus>('UPCOMING');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [location, setLocation] = useState('');
  const [theme, setTheme] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && initialEvent) {
      setTitle(initialEvent.title);
      setCategory(initialEvent.category);
      setStatus(initialEvent.status);
      setStartDate(initialEvent.startDate);
      setEndDate(initialEvent.endDate ?? '');
      setStartTime(initialEvent.startTime ?? '');
      setLocation(initialEvent.location ?? '');
      setTheme(initialEvent.theme ?? '');
      setDescription(initialEvent.description ?? '');
      setNotes(initialEvent.notes ?? '');
    } else {
      setTitle('');
      setCategory('SPECIAL_PROGRAMME');
      setStatus('UPCOMING');
      setStartDate(defaultStartDate ?? '');
      setEndDate('');
      setStartTime('');
      setLocation('');
      setTheme('');
      setDescription('');
      setNotes('');
    }
    setErrorMessage(null);
  }, [open, mode, initialEvent, defaultStartDate]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMessage(null);

    const payload = {
      title,
      category,
      status,
      startDate,
      endDate: endDate.trim() || null,
      startTime: startTime.trim() || null,
      location: location.trim() || null,
      theme: theme.trim() || null,
      description: description.trim() || null,
      notes: notes.trim() || null,
    };

    const parsed =
      mode === 'create'
        ? createEventSchema.safeParse(payload)
        : updateEventSchema.safeParse(payload);

    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? 'Please check the event form fields.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        mode === 'create' ? '/api/events' : `/api/events/${initialEvent?.id}`;
      const method = mode === 'create' ? 'POST' : 'PATCH';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });

      const data = (await res.json().catch(() => ({}))) as {
        event?: EventDetail;
        error?: string;
      };

      if (!res.ok || !data.event) {
        setErrorMessage(data.error ?? 'Failed to save event.');
        return;
      }

      onSuccess(data.event);
      onClose();
    } catch {
      setErrorMessage('Network error while saving event. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-form-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24212B]/45 p-4"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#E8E5ED] bg-white shadow-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E8E5ED] px-6 py-4">
          <div>
            <h2
              id="event-form-modal-title"
              className="text-base font-semibold text-[#24212B]"
            >
              {mode === 'create' ? 'Create Event / Programme' : 'Edit Event / Programme'}
            </h2>
            <p className="text-xs text-[#77727F]">
              Schedule church activities and link required creative deliverables.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#77727F] hover:bg-[#F8F7FA] hover:text-[#24212B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
            >
              {errorMessage}
            </div>
          )}

          <div>
            <label
              htmlFor="event-title-input"
              className="block text-xs font-medium text-[#24212B] mb-1"
            >
              Event Title <span className="text-[#DC2626]">*</span>
            </label>
            <Input
              id="event-title-input"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Easter Revival Convention"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="event-category-select"
                className="block text-xs font-medium text-[#24212B] mb-1"
              >
                Category
              </label>
              <select
                id="event-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as EventCategory)}
                className="w-full rounded-lg border border-[#E8E5ED] bg-white px-3 py-2 text-sm text-[#24212B] focus:outline-none focus:ring-2 focus:ring-[#6541A5]"
              >
                {EVENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {EVENT_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="event-status-select"
                className="block text-xs font-medium text-[#24212B] mb-1"
              >
                Status
              </label>
              <select
                id="event-status-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as EventStatus)}
                className="w-full rounded-lg border border-[#E8E5ED] bg-white px-3 py-2 text-sm text-[#24212B] focus:outline-none focus:ring-2 focus:ring-[#6541A5]"
              >
                {EVENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {EVENT_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="event-start-date-input"
                className="block text-xs font-medium text-[#24212B] mb-1"
              >
                Start Date <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                id="event-start-date-input"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div>
              <label
                htmlFor="event-end-date-input"
                className="block text-xs font-medium text-[#24212B] mb-1"
              >
                End Date (optional)
              </label>
              <Input
                id="event-end-date-input"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <div>
              <label
                htmlFor="event-start-time-input"
                className="block text-xs font-medium text-[#24212B] mb-1"
              >
                Start Time (24h HH:MM)
              </label>
              <Input
                id="event-start-time-input"
                placeholder="09:30"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="event-location-input"
                className="block text-xs font-medium text-[#24212B] mb-1"
              >
                Location
              </label>
              <Input
                id="event-location-input"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Main Auditorium"
              />
            </div>

            <div>
              <label
                htmlFor="event-theme-input"
                className="block text-xs font-medium text-[#24212B] mb-1"
              >
                Programme Theme
              </label>
              <Input
                id="event-theme-input"
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                placeholder="e.g. Walking in Light"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="event-description-input"
              className="block text-xs font-medium text-[#24212B] mb-1"
            >
              Description
            </label>
            <textarea
              id="event-description-input"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Overview of sessions, speakers, or special programme flow..."
              className="w-full rounded-lg border border-[#E8E5ED] bg-white px-3 py-2 text-sm text-[#24212B] focus:outline-none focus:ring-2 focus:ring-[#6541A5]"
            />
          </div>

          <div>
            <label
              htmlFor="event-notes-input"
              className="block text-xs font-medium text-[#24212B] mb-1"
            >
              Creative &amp; Media Notes
            </label>
            <textarea
              id="event-notes-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Colour direction, projection specs, or sermon notes..."
              className="w-full rounded-lg border border-[#E8E5ED] bg-white px-3 py-2 text-sm text-[#24212B] focus:outline-none focus:ring-2 focus:ring-[#6541A5]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#E8E5ED] pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={submitting}>
              {mode === 'create' ? 'Create Event' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
