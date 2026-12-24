'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  MessageSquareText,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '@crelune/ui';
import {
  CAPTION_TEMPLATE_CATEGORIES,
  CAPTION_TEMPLATE_CATEGORY_LABELS,
  CAPTION_TEMPLATE_PLACEHOLDERS,
  type CaptionTemplateCategory,
  type CaptionTemplateDto,
} from '@crelune/shared';
import {
  CaptionApiError,
  createCaptionTemplateRequest,
  deleteCaptionTemplateRequest,
  updateCaptionTemplateRequest,
} from '@/lib/captions/caption-api-client';

export interface CaptionTemplatesCardProps {
  initialTemplates: CaptionTemplateDto[];
}

export function CaptionTemplatesCard({
  initialTemplates,
}: CaptionTemplatesCardProps) {
  const [templates, setTemplates] =
    useState<CaptionTemplateDto[]>(initialTemplates);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CaptionTemplateCategory>('BIRTHDAY');
  const [body, setBody] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('BIRTHDAY');
    setBody('');
    setIsDefault(false);
    setIsFormOpen(false);
  };

  const openCreate = () => {
    setEditingId(null);
    setTitle('');
    setCategory('BIRTHDAY');
    setBody('');
    setIsDefault(false);
    setError(null);
    setBanner(null);
    setIsFormOpen(true);
  };

  const openEdit = (tpl: CaptionTemplateDto) => {
    setEditingId(tpl.id);
    setTitle(tpl.title);
    setCategory(tpl.category);
    setBody(tpl.body);
    setIsDefault(tpl.isDefault);
    setError(null);
    setBanner(null);
    setIsFormOpen(true);
  };

  const appendPlaceholder = (token: string) => {
    setBody((prev) => (prev.length === 0 ? token : `${prev} ${token}`));
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSaving) return;

    if (title.trim().length < 2) {
      setError('Template title must be at least 2 characters.');
      return;
    }
    if (body.trim().length < 5) {
      setError('Caption body must be at least 5 characters.');
      return;
    }

    setIsSaving(true);
    setError(null);
    setBanner(null);

    try {
      if (editingId) {
        const updated = await updateCaptionTemplateRequest(editingId, {
          title: title.trim(),
          category,
          body: body.trim(),
          isDefault,
        });
        setTemplates((prev) =>
          prev
            .map((item) => {
              if (item.id === updated.id) return updated;
              if (updated.isDefault && item.category === updated.category) {
                return { ...item, isDefault: false };
              }
              return item;
            })
            .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.title.localeCompare(b.title))
        );
        setBanner(`Updated caption template "${updated.title}".`);
      } else {
        const created = await createCaptionTemplateRequest({
          title: title.trim(),
          category,
          body: body.trim(),
          isDefault,
        });
        setTemplates((prev) => {
          const adjusted = created.isDefault
            ? prev.map((item) =>
                item.category === created.category
                  ? { ...item, isDefault: false }
                  : item
              )
            : prev;
          return [...adjusted, created].sort(
            (a, b) =>
              Number(b.isDefault) - Number(a.isDefault) ||
              a.category.localeCompare(b.category) ||
              a.title.localeCompare(b.title)
          );
        });
        setBanner(`Saved caption template "${created.title}".`);
      }
      resetForm();
    } catch (err) {
      setError(
        err instanceof CaptionApiError
          ? err.message
          : 'Unable to save caption template.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (tpl: CaptionTemplateDto) => {
    if (deletingId) return;
    setDeletingId(tpl.id);
    setError(null);
    setBanner(null);

    try {
      await deleteCaptionTemplateRequest(tpl.id);
      setTemplates((prev) => prev.filter((item) => item.id !== tpl.id));
      if (editingId === tpl.id) resetForm();
      setBanner(`Deleted caption template "${tpl.title}".`);
    } catch (err) {
      setError(
        err instanceof CaptionApiError
          ? err.message
          : 'Unable to delete caption template.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-[#6541A5]" />
              <CardTitle>Reusable Post Caption Templates</CardTitle>
            </div>
            <CardDescription>
              Save church birthday blessings and event captions for 1-click copying from every Design Job.
            </CardDescription>
          </div>
          {!isFormOpen && (
            <Button type="button" variant="secondary" size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              New Template
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {banner && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-xs font-medium text-[#166534]"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
              {banner}
            </span>
            <button
              type="button"
              aria-label="Dismiss caption banner"
              onClick={() => setBanner(null)}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <span>{error}</span>
          </div>
        )}

        {isFormOpen && (
          <form
            onSubmit={handleSave}
            className="space-y-4 rounded-xl border border-[#D3CAEC] bg-[#F8F7FA]/70 p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Template Title"
                required
                placeholder="e.g., Warm Sunday Birthday Wish"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isSaving}
              />
              <div className="space-y-1.5">
                <label
                  htmlFor="caption-template-category"
                  className="block text-xs font-medium text-[#24212B]"
                >
                  Category
                </label>
                <select
                  id="caption-template-category"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as CaptionTemplateCategory)
                  }
                  disabled={isSaving}
                  className="h-9.5 w-full rounded-lg border border-[#E8E5ED] bg-white px-3 text-sm text-[#24212B]"
                >
                  {CAPTION_TEMPLATE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CAPTION_TEMPLATE_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="caption-template-body"
                className="block text-xs font-medium text-[#24212B]"
              >
                Caption Body
              </label>
              <textarea
                id="caption-template-body"
                rows={4}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                disabled={isSaving}
                placeholder="Happy Birthday, {{name}}! May God bless your new year..."
                className="w-full rounded-lg border border-[#E8E5ED] bg-white px-3 py-2 text-sm text-[#24212B] focus:border-[#6541A5] focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {CAPTION_TEMPLATE_PLACEHOLDERS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => appendPlaceholder(p.token)}
                    title={p.description}
                    className="rounded-md border border-[#E8E5ED] bg-white px-2 py-0.5 font-mono text-[11px] text-[#6541A5] hover:border-[#A99AD1] hover:bg-[#EFEBF8]/60"
                  >
                    {p.token}
                  </button>
                ))}
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#24212B]">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                disabled={isSaving}
                className="h-4 w-4 rounded border-[#E8E5ED] accent-[#6541A5]"
              />
              <span>Set as default template for this category</span>
            </label>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={resetForm}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isSaving}
              >
                {editingId ? 'Save Template' : 'Create Template'}
              </Button>
            </div>
          </form>
        )}

        {templates.length === 0 ? (
          <p className="text-xs text-[#77727F]">
            No custom templates saved yet. Built-in starter captions remain available automatically in every Design Job&apos;s Designer Copy Pack.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {templates.map((tpl) => (
              <li
                key={tpl.id}
                className="flex flex-col gap-3 rounded-xl border border-[#E8E5ED] bg-white p-3.5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#24212B]">
                      {tpl.title}
                    </span>
                    <Badge variant="default" size="sm">
                      {CAPTION_TEMPLATE_CATEGORY_LABELS[tpl.category]}
                    </Badge>
                    {tpl.isDefault && (
                      <Badge variant="primary" size="sm">
                        <Star className="mr-1 h-3 w-3" />
                        Default
                      </Badge>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-xs text-[#77727F] line-clamp-3">
                    {tpl.body}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEdit(tpl)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    isLoading={deletingId === tpl.id}
                    disabled={deletingId !== null}
                    onClick={() => handleDelete(tpl)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
