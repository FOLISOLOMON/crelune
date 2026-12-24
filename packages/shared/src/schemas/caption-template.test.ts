import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STARTER_CAPTION_TEMPLATES,
  renderCaptionTemplate,
} from '../domain/caption-template.js';
import {
  createCaptionTemplateSchema,
  updateCaptionTemplateSchema,
} from './caption-template.js';

describe('Caption Templates Domain & Schemas', () => {
  it('renders known placeholders safely and uses preferredName fallback', () => {
    const rendered = renderCaptionTemplate(
      'Happy Birthday {{name}}! Celebrate {{preferredName}} on {{birthdayDate}}.\n\n{{eventTheme}}',
      {
        name: 'Ama Mensah',
        preferredName: null,
        birthdayDate: 'Sun, 29 Nov 2026',
      }
    );

    expect(rendered).toBe(
      'Happy Birthday Ama Mensah! Celebrate Ama Mensah on Sun, 29 Nov 2026.'
    );
  });

  it('ships starter birthday, event, and general templates', () => {
    expect(DEFAULT_STARTER_CAPTION_TEMPLATES.length).toBe(3);
    const eventStarter = DEFAULT_STARTER_CAPTION_TEMPLATES.find(
      (t) => t.category === 'EVENT'
    );
    expect(eventStarter).toBeDefined();
    const out = renderCaptionTemplate(eventStarter!.body, {
      eventTitle: 'Harvest Praise',
      eventTheme: 'Grace Abounds',
      eventDate: 'Sun, 29 Nov 2026',
      eventTime: '09:00',
      eventLocation: 'Main Sanctuary',
    });
    expect(out).toContain('Harvest Praise');
    expect(out).toContain('Main Sanctuary');
  });

  it('validates create and update caption template schemas', () => {
    expect(
      createCaptionTemplateSchema.safeParse({
        title: 'Sunday Birthday Blessing',
        category: 'BIRTHDAY',
        body: 'Happy Birthday {{name}}!',
        isDefault: true,
      }).success
    ).toBe(true);

    expect(
      createCaptionTemplateSchema.safeParse({
        title: 'A',
        body: 'Too',
      }).success
    ).toBe(false);

    expect(updateCaptionTemplateSchema.safeParse({}).success).toBe(false);
    expect(
      updateCaptionTemplateSchema.safeParse({ isDefault: true }).success
    ).toBe(true);
  });
});
