import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
  password: z.string().min(1, 'Enter your password').max(128),
  returnTo: z.string().optional(),
});

export const registerSchema = z
  .object({
    displayName: z.string().trim().min(2, 'Name must contain at least 2 characters').max(60),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, 'Username must contain at least 3 characters')
      .max(24)
      .regex(/^[a-z0-9_]+$/, 'Use only lowercase letters, numbers, and underscores'),
    email: z.string().trim().email('Enter a valid email address').max(254),
    password: z
      .string()
      .min(8, 'Password must contain at least 8 characters')
      .max(128)
      .regex(/[a-z]/, 'Add a lowercase letter')
      .regex(/[A-Z]/, 'Add an uppercase letter')
      .regex(/[0-9]/, 'Add a number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
