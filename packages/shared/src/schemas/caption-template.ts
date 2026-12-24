/**
 * CRELUNE — Saved Post Caption Template Zod Contracts & DTOs
 */

import { z } from 'zod';
import {
  CAPTION_TEMPLATE_CATEGORIES,
  type CaptionTemplateCategory,
} from '../domain/caption-template.js';
import { memberIdParamSchema } from './member.js';

export const CAPTION_TEMPLATE_TITLE_MAX_LENGTH = 100;
export const CAPTION_TEMPLATE_BODY_MAX_LENGTH = 2000;

export const captionTemplateIdParamSchema = memberIdParamSchema;

export const createCaptionTemplateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Template title must be at least 2 characters')
      .max(
        CAPTION_TEMPLATE_TITLE_MAX_LENGTH,
        `Template title must not exceed ${CAPTION_TEMPLATE_TITLE_MAX_LENGTH} characters`
      ),
    category: z.enum(CAPTION_TEMPLATE_CATEGORIES).default('BIRTHDAY'),
    body: z
      .string()
      .trim()
      .min(5, 'Caption body must be at least 5 characters')
      .max(
        CAPTION_TEMPLATE_BODY_MAX_LENGTH,
        `Caption body must not exceed ${CAPTION_TEMPLATE_BODY_MAX_LENGTH} characters`
      ),
    isDefault: z.boolean().optional().default(false),
  })
  .strict();

export type CreateCaptionTemplateInput = z.infer<
  typeof createCaptionTemplateSchema
>;

export const updateCaptionTemplateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Template title must be at least 2 characters')
      .max(
        CAPTION_TEMPLATE_TITLE_MAX_LENGTH,
        `Template title must not exceed ${CAPTION_TEMPLATE_TITLE_MAX_LENGTH} characters`
      )
      .optional(),
    category: z.enum(CAPTION_TEMPLATE_CATEGORIES).optional(),
    body: z
      .string()
      .trim()
      .min(5, 'Caption body must be at least 5 characters')
      .max(
        CAPTION_TEMPLATE_BODY_MAX_LENGTH,
        `Caption body must not exceed ${CAPTION_TEMPLATE_BODY_MAX_LENGTH} characters`
      )
      .optional(),
    isDefault: z.boolean().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.title === undefined &&
      data.category === undefined &&
      data.body === undefined &&
      data.isDefault === undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide at least one caption template field to update.',
      });
    }
  });

export type UpdateCaptionTemplateInput = z.infer<
  typeof updateCaptionTemplateSchema
>;

export interface CaptionTemplateDto {
  id: string;
  title: string;
  category: CaptionTemplateCategory;
  body: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}
