-- =============================================================================
-- CRELUNE Milestone 7.1 — Programmes & Events Database Integrity Constraints
--
-- Idempotent PostgreSQL CHECK constraints complementing Prisma composite unique
-- constraints and composite foreign keys in `packages/database/prisma/schema.prisma`:
--   1. Enforces `end_date IS NULL OR end_date >= start_date` on `events`.
--   2. Enforces 24-hour HH:MM civil clock format on `events.start_time`.
--   3. Enforces archive state consistency (`is_active` vs. `archived_at`).
--   4. Enforces sane lead-day bounds (`0..365`) on `event_reminders`.
--
-- Apply via direct connection (`DATABASE_URL_UNPOOLED`).
-- =============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_events_date_range'
  ) THEN
    ALTER TABLE events
      ADD CONSTRAINT chk_events_date_range
      CHECK (end_date IS NULL OR end_date >= start_date);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_events_start_time_format'
  ) THEN
    ALTER TABLE events
      ADD CONSTRAINT chk_events_start_time_format
      CHECK (
        start_time IS NULL
        OR start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_events_archive_consistency'
  ) THEN
    ALTER TABLE events
      ADD CONSTRAINT chk_events_archive_consistency
      CHECK (
        (is_active = true AND archived_at IS NULL)
        OR (is_active = false AND archived_at IS NOT NULL)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_event_reminders_lead_days_range'
  ) THEN
    ALTER TABLE event_reminders
      ADD CONSTRAINT chk_event_reminders_lead_days_range
      CHECK (lead_days >= 0 AND lead_days <= 365);
  END IF;
END
$$;
