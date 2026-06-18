import { z } from 'zod';
import { normalizeTags } from '../utils/strings.js';

export const BOOK_STATUSES = ['want_to_read', 'reading', 'finished', 'paused', 'abandoned'];

const optionalText = (max) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z.string().trim().max(max).nullable().optional(),
  );

const optionalNumber = (schema) =>
  z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? null : Number(value)),
    schema.nullable(),
  );

const checkbox = z.preprocess(
  (value) => value === 'on' || value === 'true' || value === true,
  z.boolean(),
);

export const bookSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(180),
    author: z.string().trim().min(1, 'Author is required').max(140),
    subtitle: optionalText(200),
    description: optionalText(2_000),
    notes: optionalText(10_000),
    review: optionalText(10_000),
    rating: optionalNumber(z.number().min(0.5).max(5).multipleOf(0.5)),
    status: z.enum(BOOK_STATUSES),
    isFavorite: checkbox,
    isPublic: checkbox,
    coverUrl: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
      z.string().url('Cover must be a valid URL').max(1_000).nullable().optional(),
    ),
    openLibraryKey: optionalText(120),
    isbn: optionalText(32),
    publishedYear: optionalNumber(
      z
        .number()
        .int()
        .min(1000)
        .max(new Date().getFullYear() + 2),
    ),
    startedAt: z.preprocess((value) => (value === '' ? null : value), z.string().date().nullable()),
    finishedAt: z.preprocess(
      (value) => (value === '' ? null : value),
      z.string().date().nullable(),
    ),
    tags: z.preprocess(normalizeTags, z.array(z.string().max(30)).max(10)),
  })
  .superRefine((data, context) => {
    if (data.startedAt && data.finishedAt && data.finishedAt < data.startedAt) {
      context.addIssue({
        code: 'custom',
        path: ['finishedAt'],
        message: 'Finish date cannot be earlier than start date',
      });
    }
  });

export const bookDraftSchema = z.object({
  title: z.string().trim().min(1).max(180),
  author: z.string().trim().min(1).max(140),
  subtitle: z.string().trim().max(200).optional().default(''),
  coverUrl: z
    .union([z.string().url().max(1_000), z.literal('')])
    .optional()
    .default(''),
  openLibraryKey: z.string().trim().max(120).optional().default(''),
  isbn: z.string().trim().max(32).optional().default(''),
  publishedYear: z.preprocess(
    (value) => (value === '' || value === undefined ? null : Number(value)),
    z
      .number()
      .int()
      .min(1000)
      .max(new Date().getFullYear() + 2)
      .nullable(),
  ),
});
