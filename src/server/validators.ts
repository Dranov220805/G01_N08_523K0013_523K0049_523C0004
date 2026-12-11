import { z } from "zod";
import { ALL_ROLES } from "./policy";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required").max(64),
  password: z.string().min(1, "Password is required").max(128),
});

export const contactUpdateSchema = z.object({
  email: z.string().trim().email("Invalid email address").max(120),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[0-9+\-() ]*$/, "Phone number contains invalid characters"),
  address: z.string().trim().min(1, "Address is required").max(255),
});

export const studentRecordSchema = z.object({
  studentCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{3,20}$/, "Student code must be 3-20 alphanumeric characters"),
  fullName: z.string().trim().min(2).max(120),
  major: z.string().trim().min(2).max(120),
  cohort: z.string().trim().min(2).max(20).default("2026"),
  email: z.string().trim().email().max(120),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[0-9+\-() ]*$/)
    .default(""),
  address: z.string().trim().max(255).default(""),
  userId: z.number().int().positive().nullable().optional(),
});

export const enrollmentCreateSchema = z.object({
  studentId: z.coerce.number().int().positive(),
  courseId: z.coerce.number().int().positive(),
});

export const gradeUpsertSchema = z.object({
  enrollmentId: z.coerce.number().int().positive(),
  midtermScore: z
    .number({ invalid_type_error: "Midterm score must be a number" })
    .finite()
    .min(0, "Score must be >= 0")
    .max(10, "Score must be <= 10"),
  finalScore: z
    .number({ invalid_type_error: "Final score must be a number" })
    .finite()
    .min(0, "Score must be >= 0")
    .max(10, "Score must be <= 10"),
});

export const roleEnumSchema = z.enum(ALL_ROLES);

export const userCreateSchema = z.object({
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_.-]{3,64}$/, "Username must be 3-64 safe characters"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  fullName: z.string().trim().min(2).max(120),
  roles: z.array(roleEnumSchema).min(1, "At least one role is required"),
});

export const userStatusSchema = z.object({
  isActive: z.boolean(),
});

export const roleAssignSchema = z.object({
  role: roleEnumSchema,
});

export const lecturerAssignSchema = z.object({
  courseId: z.coerce.number().int().positive(),
  lecturerUserId: z.coerce.number().int().positive(),
});
