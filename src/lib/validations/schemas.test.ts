import { describe, it, expect } from "vitest";
import {
  loginSchema,
  registerSchema,
  magicLinkSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  mfaVerifySchema,
  updateProfileSchema,
  createOrganizationSchema,
  inviteMemberSchema,
  updateMemberRoleSchema,
  createProjectSchema,
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
} from "@/lib/validations/schemas";

// ============================================================
// AUTH SCHEMAS
// ============================================================

describe("loginSchema", () => {
  it("accepts valid credentials", () => {
    const result = loginSchema.safeParse({ email: "user@test.com", password: "password123" });
    expect(result.success).toBe(true);
  });

  it("rejects empty email", () => {
    const result = loginSchema.safeParse({ email: "", password: "pass" });
    expect(result.success).toBe(false);
  });

  it("rejects invalid email format", () => {
    const result = loginSchema.safeParse({ email: "not-email", password: "pass" });
    expect(result.success).toBe(false);
  });

  it("normalizes email to lowercase", () => {
    const result = loginSchema.safeParse({ email: "User@TEST.com", password: "pass" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("user@test.com");
    }
  });

  it("rejects empty password", () => {
    const result = loginSchema.safeParse({ email: "user@test.com", password: "" });
    expect(result.success).toBe(false);
  });
});

describe("registerSchema", () => {
  const validData = {
    fullName: "John Doe",
    email: "john@test.com",
    password: "Password1!",
    confirmPassword: "Password1!",
  };

  it("accepts valid registration data", () => {
    expect(registerSchema.safeParse(validData).success).toBe(true);
  });

  it("rejects short names", () => {
    expect(registerSchema.safeParse({ ...validData, fullName: "J" }).success).toBe(false);
  });

  it("rejects weak passwords - no uppercase", () => {
    expect(registerSchema.safeParse({
      ...validData, password: "password1!", confirmPassword: "password1!",
    }).success).toBe(false);
  });

  it("rejects weak passwords - no lowercase", () => {
    expect(registerSchema.safeParse({
      ...validData, password: "PASSWORD1!", confirmPassword: "PASSWORD1!",
    }).success).toBe(false);
  });

  it("rejects weak passwords - no number", () => {
    expect(registerSchema.safeParse({
      ...validData, password: "Password!!", confirmPassword: "Password!!",
    }).success).toBe(false);
  });

  it("rejects weak passwords - no special char", () => {
    expect(registerSchema.safeParse({
      ...validData, password: "Password11", confirmPassword: "Password11",
    }).success).toBe(false);
  });

  it("rejects short passwords", () => {
    expect(registerSchema.safeParse({
      ...validData, password: "Pa1!", confirmPassword: "Pa1!",
    }).success).toBe(false);
  });

  it("rejects mismatched passwords", () => {
    const result = registerSchema.safeParse({
      ...validData, confirmPassword: "DifferentPassword1!",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0]?.message).toContain("do not match");
    }
  });
});

describe("magicLinkSchema", () => {
  it("accepts valid email", () => {
    expect(magicLinkSchema.safeParse({ email: "user@test.com" }).success).toBe(true);
  });

  it("rejects invalid email", () => {
    expect(magicLinkSchema.safeParse({ email: "invalid" }).success).toBe(false);
  });
});

describe("forgotPasswordSchema", () => {
  it("accepts valid email", () => {
    expect(forgotPasswordSchema.safeParse({ email: "user@test.com" }).success).toBe(true);
  });
});

describe("resetPasswordSchema", () => {
  it("accepts valid matching passwords", () => {
    const result = resetPasswordSchema.safeParse({
      password: "NewPass1!",
      confirmPassword: "NewPass1!",
    });
    expect(result.success).toBe(true);
  });

  it("rejects mismatched passwords", () => {
    const result = resetPasswordSchema.safeParse({
      password: "NewPass1!",
      confirmPassword: "Different1!",
    });
    expect(result.success).toBe(false);
  });
});

describe("mfaVerifySchema", () => {
  it("accepts valid 6-digit code", () => {
    const result = mfaVerifySchema.safeParse({
      code: "123456",
      factorId: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(result.success).toBe(true);
  });

  it("rejects non-numeric codes", () => {
    expect(mfaVerifySchema.safeParse({
      code: "abcdef",
      factorId: "550e8400-e29b-41d4-a716-446655440000",
    }).success).toBe(false);
  });

  it("rejects codes with wrong length", () => {
    expect(mfaVerifySchema.safeParse({
      code: "12345",
      factorId: "550e8400-e29b-41d4-a716-446655440000",
    }).success).toBe(false);
  });

  it("rejects invalid UUID for factorId", () => {
    expect(mfaVerifySchema.safeParse({
      code: "123456",
      factorId: "not-a-uuid",
    }).success).toBe(false);
  });
});

describe("updateProfileSchema", () => {
  it("accepts valid partial updates", () => {
    expect(updateProfileSchema.safeParse({ fullName: "New Name" }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ bio: "My bio" }).success).toBe(true);
    expect(updateProfileSchema.safeParse({}).success).toBe(true);
  });

  it("rejects too-long bio", () => {
    expect(updateProfileSchema.safeParse({ bio: "x".repeat(501) }).success).toBe(false);
  });
});

// ============================================================
// ORGANIZATION SCHEMAS
// ============================================================

describe("createOrganizationSchema", () => {
  it("accepts valid org data", () => {
    const result = createOrganizationSchema.safeParse({
      name: "Acme Corp",
      slug: "acme-corp",
    });
    expect(result.success).toBe(true);
  });

  it("rejects short names", () => {
    expect(createOrganizationSchema.safeParse({ name: "A", slug: "aa" }).success).toBe(false);
  });

  it("rejects invalid slug format - uppercase", () => {
    expect(createOrganizationSchema.safeParse({ name: "Test", slug: "INVALID" }).success).toBe(false);
  });

  it("rejects invalid slug format - spaces", () => {
    expect(createOrganizationSchema.safeParse({ name: "Test", slug: "has spaces" }).success).toBe(false);
  });

  it("rejects slug starting with hyphen", () => {
    expect(createOrganizationSchema.safeParse({ name: "Test", slug: "-invalid" }).success).toBe(false);
  });

  it("accepts slug with hyphens in middle", () => {
    expect(createOrganizationSchema.safeParse({ name: "Test", slug: "my-org-name" }).success).toBe(true);
  });
});

describe("inviteMemberSchema", () => {
  const validData = {
    email: "invite@test.com",
    role: "member" as const,
    orgId: "550e8400-e29b-41d4-a716-446655440000",
  };

  it("accepts valid invitation", () => {
    expect(inviteMemberSchema.safeParse(validData).success).toBe(true);
  });

  it("accepts all valid roles", () => {
    for (const role of ["org_admin", "manager", "member", "guest"] as const) {
      expect(inviteMemberSchema.safeParse({ ...validData, role }).success).toBe(true);
    }
  });

  it("rejects super_admin role", () => {
    expect(inviteMemberSchema.safeParse({ ...validData, role: "super_admin" }).success).toBe(false);
  });

  it("rejects invalid orgId", () => {
    expect(inviteMemberSchema.safeParse({ ...validData, orgId: "not-uuid" }).success).toBe(false);
  });
});

describe("updateMemberRoleSchema", () => {
  it("accepts valid role update", () => {
    const result = updateMemberRoleSchema.safeParse({
      memberId: "550e8400-e29b-41d4-a716-446655440000",
      role: "manager",
      orgId: "550e8400-e29b-41d4-a716-446655440001",
    });
    expect(result.success).toBe(true);
  });
});

// ============================================================
// PROJECT & TASK SCHEMAS
// ============================================================

describe("createProjectSchema", () => {
  const validData = {
    name: "Web Platform",
    identifier: "WEB",
    orgId: "550e8400-e29b-41d4-a716-446655440000",
  };

  it("accepts valid project data", () => {
    expect(createProjectSchema.safeParse(validData).success).toBe(true);
  });

  it("rejects lowercase identifier", () => {
    expect(createProjectSchema.safeParse({ ...validData, identifier: "web" }).success).toBe(false);
  });

  it("rejects identifier starting with number", () => {
    expect(createProjectSchema.safeParse({ ...validData, identifier: "1WEB" }).success).toBe(false);
  });

  it("accepts valid identifiers", () => {
    for (const id of ["AB", "WEB", "SYN", "PROJ1", "A2B3C4"]) {
      expect(createProjectSchema.safeParse({ ...validData, identifier: id }).success).toBe(true);
    }
  });

  it("rejects too-long identifiers", () => {
    expect(createProjectSchema.safeParse({ ...validData, identifier: "TOOLONG1" }).success).toBe(false);
  });
});

describe("createTaskSchema", () => {
  const validData = {
    title: "Implement feature",
    projectId: "550e8400-e29b-41d4-a716-446655440000",
  };

  it("accepts minimal task data with defaults", () => {
    const result = createTaskSchema.safeParse(validData);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.status).toBe("backlog");
      expect(result.data.priority).toBe("none");
    }
  });

  it("accepts full task data", () => {
    const result = createTaskSchema.safeParse({
      ...validData,
      description: "Full description",
      status: "todo",
      priority: "high",
      assigneeId: "550e8400-e29b-41d4-a716-446655440001",
      estimatedPoints: 5,
      dueDate: "2026-06-01",
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty title", () => {
    expect(createTaskSchema.safeParse({ ...validData, title: "" }).success).toBe(false);
  });

  it("rejects negative estimated points", () => {
    expect(createTaskSchema.safeParse({ ...validData, estimatedPoints: -1 }).success).toBe(false);
  });

  it("rejects invalid status", () => {
    expect(createTaskSchema.safeParse({ ...validData, status: "invalid" }).success).toBe(false);
  });

  it("rejects invalid priority", () => {
    expect(createTaskSchema.safeParse({ ...validData, priority: "invalid" }).success).toBe(false);
  });
});

describe("moveTaskSchema", () => {
  it("accepts valid move data", () => {
    const result = moveTaskSchema.safeParse({
      taskId: "550e8400-e29b-41d4-a716-446655440000",
      status: "in_progress",
      position: 2,
    });
    expect(result.success).toBe(true);
  });

  it("rejects negative position", () => {
    expect(moveTaskSchema.safeParse({
      taskId: "550e8400-e29b-41d4-a716-446655440000",
      status: "todo",
      position: -1,
    }).success).toBe(false);
  });
});
