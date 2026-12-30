import { z } from 'zod';
import {
  BUSINESS_CATEGORIES,
  MARINDUQUE_MUNICIPALITIES,
} from '@/src/config/constants';

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().optional(),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .regex(/[A-Z]/, 'Include at least one uppercase letter.')
  .regex(/[a-z]/, 'Include at least one lowercase letter.')
  .regex(/[0-9]/, 'Include at least one number.');

export const customerRegistrationSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Please enter your full name.')
      .max(100, 'Full name is too long.'),
    email: z
      .string()
      .trim()
      .min(1, 'Email address is required.')
      .email('Please enter a valid email address.'),
    municipality: z
      .string()
      .trim()
      .min(2, 'Please select your municipality.'),
    barangay: z
      .string()
      .trim()
      .max(100, 'Barangay name is too long.')
      .optional(),
    phone: z
      .string()
      .trim()
      .max(25, 'Phone number is too long.')
      .refine(
        (val) => !val || /^[0-9+\-\s()]{7,25}$/.test(val),
        'Please enter a valid phone number.'
      )
      .optional(),
    password: passwordRule,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    acceptTerms: z.literal(true, {
      error: 'You must accept the Terms of Service and Privacy Policy.',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export type CustomerRegistrationValues = z.infer<typeof customerRegistrationSchema>;

export const businessRegistrationSchema = z
  .object({
    ownerFullName: z
      .string()
      .trim()
      .min(2, 'Owner full name is required.')
      .max(100, 'Owner name is too long.'),
    businessName: z
      .string()
      .trim()
      .min(2, 'Business name is required.')
      .max(120, 'Business name is too long.'),
    email: z
      .string()
      .trim()
      .min(1, 'Email address is required.')
      .email('Please enter a valid email address.'),
    password: passwordRule,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    category: z.enum(BUSINESS_CATEGORIES, {
      error: 'Please select a business category.',
    }),
    municipality: z.enum(MARINDUQUE_MUNICIPALITIES, {
      error: 'Please select a municipality.',
    }),
    acceptTerms: z.literal(true, {
      error: 'You must accept the Terms of Service and Privacy Policy.',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export type BusinessRegistrationValues = z.infer<typeof businessRegistrationSchema>;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .email('Please enter a valid email address.'),
});

export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: passwordRule,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export const profileUpdateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(100, 'Full name is too long.'),
});

export type ProfileUpdateValues = z.infer<typeof profileUpdateSchema>;

export const businessProfileSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, 'Business name must be at least 2 characters.')
    .max(120, 'Business name is too long.'),
  category: z.enum(BUSINESS_CATEGORIES, {
    error: 'Please select a business category.',
  }),
  municipality: z.enum(MARINDUQUE_MUNICIPALITIES, {
    error: 'Please select a municipality.',
  }),
  description: z
    .string()
    .trim()
    .max(400, 'Description must be 400 characters or fewer.')
    .optional(),
});

export type BusinessProfileValues = z.infer<typeof businessProfileSchema>;
