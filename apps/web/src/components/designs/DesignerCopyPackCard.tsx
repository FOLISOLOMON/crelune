'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  ClipboardCopy,
  Download,
  Sparkles,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@crelune/ui';
import {
  DEFAULT_STARTER_CAPTION_TEMPLATES,
  formatCivilDateWithWeekday,
  renderCaptionTemplate,
  type CaptionTemplateCategory,
  type CaptionTemplateDto,
  type DesignJobDetail,
} from '@crelune/shared';

export interface DesignerCopyPackCardProps {
  job: DesignJobDetail;
  captionTemplates?: CaptionTemplateDto[];
  birthdayDateIso?: string | null;
}

type CopyFieldKey = 'name' | 'event' | 'copy' | 'caption';

interface TemplateChoice {
  id: string;
  label: string;
  category: CaptionTemplateCategory;
  body: string;
  isDefault: boolean;
}

function defaultCategoryForJob(job: DesignJobDetail): CaptionTemplateCategory {
  if (job.category === 'BIRTHDAY_FLYER') return 'BIRTHDAY';
  if (job.event) return 'EVENT';
  return 'GENERAL';
}

export function DesignerCopyPackCard({
  job,
  captionTemplates = [],
  birthdayDateIso = null,
}: DesignerCopyPackCardProps) {
  const targetCategory = defaultCategoryForJob(job);

  const templateChoices = useMemo<TemplateChoice[]>(() => {
    const saved: TemplateChoice[] = captionTemplates.map((tpl) => ({
      id: `saved:${tpl.id}`,
      label: `${tpl.title}${tpl.isDefault ? ' (Default)' : ''}`,
      category: tpl.category,
      body: tpl.body,
      isDefault: tpl.isDefault,
    }));
    const starters: TemplateChoice[] = DEFAULT_STARTER_CAPTION_TEMPLATES.map(
      (tpl) => ({
        id: `starter:${tpl.id}`,
        label: tpl.title,
        category: tpl.category,
        body: tpl.body,
        isDefault: false,
      })
    );
    return [...saved, ...starters];
  }, [captionTemplates]);

  const initialChoice = useMemo(() => {
    const savedDefault = templateChoices.find(
      (c) => c.id.startsWith('saved:') && c.category === targetCategory && c.isDefault
    );
    if (savedDefault) return savedDefault;
    const savedSameCat = templateChoices.find(
      (c) => c.id.startsWith('saved:') && c.category === targetCategory
    );
    if (savedSameCat) return savedSameCat;
    const starterSameCat = templateChoices.find(
      (c) => c.id.startsWith('starter:') && c.category === targetCategory
    );
    return starterSameCat ?? templateChoices[0];
  }, [templateChoices, targetCategory]);

  const effectiveBirthdayIso = birthdayDateIso ?? job.dueDate;

  const renderContext = useMemo(
    () => ({
      name: job.member?.fullName ?? null,
      preferredName: job.member?.preferredName ?? null,
      birthdayDate:
        job.category === 'BIRTHDAY_FLYER' && effectiveBirthdayIso
          ? formatCivilDateWithWeekday(effectiveBirthdayIso)
          : null,
      eventTitle: job.event?.title ?? null,
      eventDate: job.event?.startDate
        ? formatCivilDateWithWeekday(job.event.startDate)
        : null,
      eventTime: job.event?.startTime ?? null,
      eventLocation: job.event?.location ?? null,
      jobTitle: job.title,
    }),
    [effectiveBirthdayIso, job]
  );

  const [selectedChoiceId, setSelectedChoiceId] = useState<string>(
    initialChoice?.id ?? ''
  );
  const [captionDraft, setCaptionDraft] = useState<string>(() =>
    initialChoice ? renderCaptionTemplate(initialChoice.body, renderContext) : ''
  );
  const [copiedKey, setCopiedKey] = useState<CopyFieldKey | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);

  const eventSummaryText = useMemo(() => {
    if (!job.event) return '';
    const lines = [
      `Event: ${job.event.title}`,
      `Date: ${formatCivilDateWithWeekday(job.event.startDate)}`,
    ];
    if (job.event.startTime) lines.push(`Time: ${job.event.startTime}`);
    if (job.event.location) lines.push(`Venue: ${job.event.location}`);
    return lines.join('\n');
  }, [job.event]);

  const copyText = async (key: CopyFieldKey, value: string) => {
    if (!value.trim()) return;
    setCopyError(null);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        throw new Error('Clipboard unavailable');
      }
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      setCopyError('Could not access clipboard automatically. Select and copy manually.');
    }
  };

  const handleSelectTemplate = (choiceId: string) => {
    setSelectedChoiceId(choiceId);
    const chosen = templateChoices.find((c) => c.id === choiceId);
    if (chosen) {
      setCaptionDraft(renderCaptionTemplate(chosen.body, renderContext));
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#6541A5]" />
          <CardTitle>Designer Copy Pack</CardTitle>
        </div>
        <CardDescription>
          Grab names, photos, event details, artwork copy, and ready-to-post captions in one click.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {copyError && (
          <p role="alert" className="text-xs font-medium text-[#DC2626]">
            {copyError}
          </p>
        )}

        {/* Quick-copy Asset Rows */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {job.member && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E8E5ED] bg-[#F8F7FA]/70 px-3 py-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#77727F]">
                  Member Name
                </p>
                <p className="truncate text-xs font-semibold text-[#24212B]">
                  {job.member.fullName}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => copyText('name', job.member!.fullName)}
              >
                {copiedKey === 'name' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                    Copied
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-3.5 w-3.5" />
                    Copy Name
                  </>
                )}
              </Button>
            </div>
          )}

          {job.member && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E8E5ED] bg-[#F8F7FA]/70 px-3 py-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#77727F]">
                  Member Photo
                </p>
                <p className="truncate text-xs font-semibold text-[#24212B]">
                  {job.member.hasPhoto ? 'Private photo ready' : 'Missing photo'}
                </p>
              </div>
              {job.member.hasPhoto ? (
                <a
                  href={`/api/members/${encodeURIComponent(job.member.id)}/photo`}
                  download
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#E8E5ED] bg-white px-2.5 text-xs font-medium text-[#6541A5] hover:bg-[#EFEBF8]/50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Photo
                </a>
              ) : (
                <Link
                  href={`/members/${job.member.id}`}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 text-xs font-medium text-[#92400E] hover:bg-[#FEF3C7]"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  No photo yet — Upload Photo
                </Link>
              )}
            </div>
          )}

          {job.event && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E8E5ED] bg-[#F8F7FA]/70 px-3 py-2 sm:col-span-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#77727F]">
                  Event Details
                </p>
                <p className="whitespace-pre-wrap text-xs text-[#24212B]">
                  {eventSummaryText}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => copyText('event', eventSummaryText)}
              >
                {copiedKey === 'event' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                    Copied
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-3.5 w-3.5" />
                    Copy Event
                  </>
                )}
              </Button>
            </div>
          )}

          {job.requiredText && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E8E5ED] bg-[#F8F7FA]/70 px-3 py-2 sm:col-span-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#77727F]">
                  Required Artwork Copy
                </p>
                <p className="truncate text-xs text-[#24212B]">
                  {job.requiredText}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => copyText('copy', job.requiredText ?? '')}
              >
                {copiedKey === 'copy' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                    Copied
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-3.5 w-3.5" />
                    Copy Text
                  </>
                )}
              </Button>
            </div>
          )}
        </div>

        {/* Rendered Post Caption Composer */}
        <div className="space-y-2 border-t border-[#E8E5ED] pt-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <label
              htmlFor="copy-pack-template"
              className="text-xs font-semibold text-[#24212B]"
            >
              Post Caption
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                id="copy-pack-template"
                value={selectedChoiceId}
                onChange={(e) => handleSelectTemplate(e.target.value)}
                className="h-8 rounded-lg border border-[#E8E5ED] bg-white px-2.5 text-xs text-[#24212B]"
              >
                {templateChoices.map((choice) => (
                  <option key={choice.id} value={choice.id}>
                    {choice.label}
                  </option>
                ))}
              </select>
              <Link
                href="/settings"
                className="text-[11px] font-medium text-[#6541A5] hover:underline"
              >
                Manage templates
              </Link>
            </div>
          </div>

          <textarea
            aria-label="Rendered post caption"
            rows={5}
            value={captionDraft}
            onChange={(e) => setCaptionDraft(e.target.value)}
            className="w-full rounded-lg border border-[#E8E5ED] bg-white px-3 py-2 text-xs leading-relaxed text-[#24212B] focus:border-[#6541A5] focus:outline-none"
          />

          <div className="flex justify-end">
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={!captionDraft.trim()}
              onClick={() => copyText('caption', captionDraft)}
            >
              {copiedKey === 'caption' ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied Caption
                </>
              ) : (
                <>
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Copy Post Caption
                </>
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
