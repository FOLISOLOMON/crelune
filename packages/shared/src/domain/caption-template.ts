/**
 * CRELUNE — Shared Caption Template Domain & Safe Placeholder Renderer
 */

export const CAPTION_TEMPLATE_CATEGORIES = [
  'BIRTHDAY',
  'EVENT',
  'GENERAL',
] as const;

export type CaptionTemplateCategory =
  (typeof CAPTION_TEMPLATE_CATEGORIES)[number];

export const CAPTION_TEMPLATE_CATEGORY_LABELS: Record<
  CaptionTemplateCategory,
  string
> = {
  BIRTHDAY: 'Birthday Blessing',
  EVENT: 'Event / Service',
  GENERAL: 'General Church Post',
};

export const CAPTION_TEMPLATE_PLACEHOLDERS = [
  { key: 'name', token: '{{name}}', description: 'Member full name' },
  {
    key: 'preferredName',
    token: '{{preferredName}}',
    description: 'Preferred name (falls back to full name)',
  },
  {
    key: 'birthdayDate',
    token: '{{birthdayDate}}',
    description: 'Birthday date with weekday',
  },
  { key: 'eventTitle', token: '{{eventTitle}}', description: 'Event title' },
  {
    key: 'eventDate',
    token: '{{eventDate}}',
    description: 'Event date with weekday',
  },
  { key: 'eventTime', token: '{{eventTime}}', description: 'Event start time' },
  {
    key: 'eventLocation',
    token: '{{eventLocation}}',
    description: 'Event venue / location',
  },
  { key: 'eventTheme', token: '{{eventTheme}}', description: 'Event theme' },
  { key: 'jobTitle', token: '{{jobTitle}}', description: 'Flyer job title' },
] as const;

export interface CaptionRenderContext {
  name?: string | null;
  preferredName?: string | null;
  birthdayDate?: string | null;
  eventTitle?: string | null;
  eventDate?: string | null;
  eventTime?: string | null;
  eventLocation?: string | null;
  eventTheme?: string | null;
  jobTitle?: string | null;
}

const KNOWN_PLACEHOLDER_REGEX =
  /\{\{\s*(name|preferredName|birthdayDate|eventTitle|eventDate|eventTime|eventLocation|eventTheme|jobTitle)\s*\}\}/g;

/**
 * Pure, safe placeholder renderer (never evaluates code).
 * Substitutes known {{token}} markers with trimmed context strings and collapses
 * excessive blank lines left by omitted optional values.
 */
export function renderCaptionTemplate(
  body: string,
  ctx: CaptionRenderContext
): string {
  const values: Record<string, string> = {
    name: ctx.name?.trim() || '',
    preferredName: ctx.preferredName?.trim() || ctx.name?.trim() || '',
    birthdayDate: ctx.birthdayDate?.trim() || '',
    eventTitle: ctx.eventTitle?.trim() || '',
    eventDate: ctx.eventDate?.trim() || '',
    eventTime: ctx.eventTime?.trim() || '',
    eventLocation: ctx.eventLocation?.trim() || '',
    eventTheme: ctx.eventTheme?.trim() || '',
    jobTitle: ctx.jobTitle?.trim() || '',
  };

  return body
    .replace(KNOWN_PLACEHOLDER_REGEX, (_match, key: string) => values[key] ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface StarterCaptionTemplate {
  id: string;
  title: string;
  category: CaptionTemplateCategory;
  body: string;
}

export const DEFAULT_STARTER_CAPTION_TEMPLATES: readonly StarterCaptionTemplate[] =
  [
    {
      id: 'starter-birthday-blessing',
      title: 'Birthday Blessing (Default)',
      category: 'BIRTHDAY',
      body: `Happy Birthday, {{name}}! 🎉

Today ({{birthdayDate}}), we celebrate God's grace over your life. May this new year bring you strength, peace, joy, and overflowing blessings in Jesus' name.

Help us wish {{preferredName}} a wonderful birthday in the comments! 🙏✨`,
    },
    {
      id: 'starter-event-announcement',
      title: 'Service / Event Announcement (Default)',
      category: 'EVENT',
      body: `Join us for {{eventTitle}}! 🙌

Theme: {{eventTheme}}
Date: {{eventDate}}
Time: {{eventTime}}
Venue: {{eventLocation}}

Invite family and friends — we can't wait to worship with you!`,
    },
    {
      id: 'starter-general-post',
      title: 'General Church Announcement (Default)',
      category: 'GENERAL',
      body: `{{jobTitle}}

Stay connected and share this update with someone today. God bless you!`,
    },
  ] as const;
