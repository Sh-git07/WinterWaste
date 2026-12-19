import { z } from 'zod';

export const publicRoleSchema = z.enum(['donor', 'ngo', 'volunteer']);
export const dietTagSchema = z.enum(['veg', 'non_veg', 'vegan', 'jain', 'eggetarian']);

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120).transform((v) => v.toLowerCase()),
  password: z.string().min(8).max(100),
  role: publicRoleSchema,
  localityId: z.string().trim().min(2).max(60),
  nightShelter: z.boolean().optional().default(false),
  capacityPerDay: z.number().int().min(1).max(10000).optional(),
  dietPrefs: z.array(dietTagSchema).max(5).optional().default([]),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(120).transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(100),
});
