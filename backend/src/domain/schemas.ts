import { z } from 'zod';

export const publicRoleSchema = z.enum(['donor', 'ngo', 'volunteer']);
export const dietTagSchema = z.enum(['veg', 'non_veg', 'vegan', 'jain', 'eggetarian']);
export const foodTypeSchema = z.enum(['hot_meal', 'packaged', 'bakery', 'raw_produce']);
export const donorSourceSchema = z.enum(['wedding', 'hotel_buffet', 'festive_party', 'restaurant', 'home_kitchen']);
export const storageMethodSchema = z.enum([
  'hot_box',
  'refrigerated',
  'insulated_container',
  'room_temp_sealed',
  'cold_storage',
]);

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120).transform((v) => v.toLowerCase()),
  password: z.string().min(8).max(100),
  role: publicRoleSchema,
  localityId: z.string().trim().min(2).max(60),
  nightShelter: z.boolean().optional().default(false),
  capacityPerDay: z.number().int().min(1).max(10000).optional(),
  dietPrefs: z.array(dietTagSchema).max(5).optional().default([]),
  inviteCode: z.string().trim().max(64).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(120).transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(100),
});

export const createDonationSchema = z.object({
  description: z.string().trim().min(5).max(300),
  source: donorSourceSchema,
  foodType: foodTypeSchema,
  quantityPackets: z.number().int().min(1).max(5000),
  preparedAt: z.string().datetime({ offset: true }),
  pickupDeadline: z.string().datetime({ offset: true }),
  storageMethod: storageMethodSchema,
  allergens: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  dietaryTags: z.array(dietTagSchema).min(1).max(5),
  localityId: z.string().trim().min(2).max(60).optional(),
  pickupAddress: z.string().trim().min(4).max(180),
  imageData: z.string().max(220_000).optional(),
});

export const collectDonationSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'Pickup code must be exactly 4 digits.'),
});

export const createFeedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(1).max(500),
  page: z.string().trim().min(1).max(120),
});
