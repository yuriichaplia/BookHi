import { z } from 'zod';

const checkbox = z.preprocess(
  (value) => value === 'on' || value === 'true' || value === true,
  z.boolean(),
);

export const profileSchema = z.object({
  displayName: z.string().trim().min(2, 'Name must contain at least 2 characters').max(60),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must contain at least 3 characters')
    .max(24)
    .regex(/^[a-z0-9_]+$/, 'Use only lowercase letters, numbers, and underscores'),
  bio: z.string().trim().max(280, 'Bio cannot exceed 280 characters').optional().default(''),
  isPublic: checkbox,
});
