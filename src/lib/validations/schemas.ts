import { z } from "zod";

// ============================================================
// AUTH VALIDATION SCHEMAS
// ============================================================

export const emailSchema = z
  .string()
  .email("Please enter a valid email address")
  .max(255, "Email must be less than 255 characters")
  .transform((v) => v.toLowerCase().trim());

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be less than 72 characters")
  .regex(/[a-z]/, "Password must contain a lowercase letter")
  .regex(/[A-Z]/, "Password must contain an uppercase letter")
  .regex(/[0-9]/, "Password must contain a number")
  .regex(/[^a-zA-Z0-9]/, "Password must contain a special character");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name must be less than 100 characters")
      .trim(),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const magicLinkSchema = z.object({
  email: emailSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const mfaVerifySchema = z.object({
  code: z
    .string()
    .length(6, "Code must be exactly 6 digits")
    .regex(/^\d{6}$/, "Code must be numeric"),
  factorId: z.string().uuid(),
});

export const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(100).trim().optional(),
  bio: z.string().max(500).optional(),
  timezone: z.string().optional(),
  avatarUrl: z.string().url().optional().or(z.literal("")),
});

// ============================================================
// ORGANIZATION SCHEMAS
// ============================================================

export const createOrganizationSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be less than 100 characters")
    .trim(),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .max(40, "Slug must be less than 40 characters")
    .regex(
      /^[a-z0-9][a-z0-9-]*[a-z0-9]$/,
      "Slug must be lowercase, alphanumeric with hyphens, and start/end with a letter or number"
    ),
  logoUrl: z.string().url().optional().or(z.literal("")),
  billingEmail: z.string().email().optional().or(z.literal("")),
});

export const inviteMemberSchema = z.object({
  email: emailSchema,
  role: z.enum(["org_admin", "manager", "member", "guest"], {
    errorMap: () => ({ message: "Please select a valid role" }),
  }),
  orgId: z.string().uuid(),
});

export const updateMemberRoleSchema = z.object({
  memberId: z.string().uuid(),
  role: z.enum(["org_admin", "manager", "member", "guest"]),
  orgId: z.string().uuid(),
});

// ============================================================
// PROJECT SCHEMAS
// ============================================================

export const createProjectSchema = z.object({
  name: z.string().min(1, "Name is required").max(200).trim(),
  description: z.string().max(2000).optional(),
  identifier: z
    .string()
    .min(2)
    .max(6)
    .regex(/^[A-Z][A-Z0-9]{1,5}$/, "Identifier must be 2-6 uppercase alphanumeric characters starting with a letter"),
  teamId: z.string().uuid().optional().nullable(),
  leadId: z.string().uuid().optional().nullable(),
  orgId: z.string().uuid(),
});

// ============================================================
// TASK SCHEMAS
// ============================================================

export const createTaskSchema = z.object({
  title: z.string().min(1, "Title is required").max(500).trim(),
  description: z.string().max(10000).optional(),
  status: z.enum(["backlog", "todo", "in_progress", "in_review", "done", "cancelled"]).default("backlog"),
  priority: z.enum(["none", "low", "medium", "high", "urgent"]).default("none"),
  projectId: z.string().uuid(),
  sprintId: z.string().uuid().optional().nullable(),
  assigneeId: z.string().uuid().optional().nullable(),
  parentTaskId: z.string().uuid().optional().nullable(),
  estimatedPoints: z.number().int().min(0).max(100).optional().nullable(),
  dueDate: z.string().optional().nullable(),
});

export const updateTaskSchema = createTaskSchema.partial().extend({
  taskId: z.string().uuid(),
});

export const moveTaskSchema = z.object({
  taskId: z.string().uuid(),
  status: z.enum(["backlog", "todo", "in_progress", "in_review", "done", "cancelled"]),
  position: z.number().int().min(0),
});

// ============================================================
// TYPE EXPORTS
// ============================================================

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type MagicLinkInput = z.infer<typeof magicLinkSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type MfaVerifyInput = z.infer<typeof mfaVerifySchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type MoveTaskInput = z.infer<typeof moveTaskSchema>;
