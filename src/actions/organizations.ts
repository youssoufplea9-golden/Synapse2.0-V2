"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createOrganizationSchema,
  inviteMemberSchema,
  updateMemberRoleSchema,
} from "@/lib/validations/schemas";

export type ActionResult = {
  error?: string;
  success?: string;
};

// ============================================================
// CREATE ORGANIZATION (via RPC — SECURITY DEFINER)
// ============================================================
export async function createOrganization(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = createOrganizationSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    logoUrl: formData.get("logoUrl") || "",
    billingEmail: formData.get("billingEmail") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_organization", {
    org_name: parsed.data.name,
    org_slug: parsed.data.slug,
    org_logo_url: parsed.data.logoUrl || null,
    org_billing_email: parsed.data.billingEmail || null,
  });

  if (error) {
    if (error.message.includes("duplicate")) {
      return { error: "An organization with this slug already exists." };
    }
    return { error: error.message };
  }

  revalidatePath("/dashboard");
  redirect(`/${parsed.data.slug}`);
}

// ============================================================
// UPDATE ORGANIZATION
// ============================================================
export async function updateOrganization(
  orgId: string,
  formData: FormData
): Promise<ActionResult> {
  const supabase = await createClient();

  const name = formData.get("name") as string;
  const billingEmail = formData.get("billingEmail") as string;
  const logoUrl = formData.get("logoUrl") as string;

  const { error } = await supabase
    .from("organizations")
    .update({
      name: name || undefined,
      billing_email: billingEmail || undefined,
      logo_url: logoUrl || undefined,
    })
    .eq("id", orgId);

  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { success: "Organization updated." };
}

// ============================================================
// INVITE MEMBER
// ============================================================
export async function inviteMember(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = inviteMemberSchema.safeParse({
    email: formData.get("email"),
    role: formData.get("role"),
    orgId: formData.get("orgId"),
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();

  // Check if user is already a member
  const { data: existing } = await supabase
    .from("organization_members")
    .select("id")
    .eq("org_id", parsed.data.orgId)
    .eq("user_id", (
      await supabase.from("profiles").select("id").eq("email", parsed.data.email).single()
    ).data?.id ?? "00000000-0000-0000-0000-000000000000")
    .maybeSingle();

  if (existing) {
    return { error: "This user is already a member of the organization." };
  }

  const { data: { user } } = await supabase.auth.getUser();

  const { error } = await supabase.from("invitations").insert({
    org_id: parsed.data.orgId,
    email: parsed.data.email,
    role: parsed.data.role,
    invited_by: user!.id,
    status: "pending",
  });

  if (error) {
    if (error.message.includes("duplicate") || error.message.includes("unique")) {
      return { error: "An invitation has already been sent to this email." };
    }
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: `Invitation sent to ${parsed.data.email}` };
}

// ============================================================
// UPDATE MEMBER ROLE
// ============================================================
export async function updateMemberRole(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = updateMemberRoleSchema.safeParse({
    memberId: formData.get("memberId"),
    role: formData.get("role"),
    orgId: formData.get("orgId"),
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("organization_members")
    .update({ role: parsed.data.role })
    .eq("id", parsed.data.memberId)
    .eq("org_id", parsed.data.orgId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: "Role updated successfully." };
}

// ============================================================
// REMOVE MEMBER
// ============================================================
export async function removeMember(
  memberId: string,
  orgId: string
): Promise<ActionResult> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("organization_members")
    .delete()
    .eq("id", memberId)
    .eq("org_id", orgId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: "Member removed." };
}

// ============================================================
// GET ORG BY SLUG (helper for pages)
// ============================================================
export async function getOrgBySlug(slug: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select("*")
    .eq("slug", slug)
    .is("deleted_at", null)
    .single();

  if (error) return null;
  return data;
}

// ============================================================
// GET ORG MEMBERS
// ============================================================
export async function getOrgMembers(orgId: string) {
  const supabase = await createClient();
  const { data: members, error: membersError } = await supabase
    .from("organization_members")
    .select("*")
    .eq("org_id", orgId)
    .order("joined_at", { ascending: true });

  if (membersError) throw membersError;
  if (!members?.length) return [];

  const userIds = [...new Set(members.map((member) => member.user_id))];
  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, full_name, email, avatar_url")
    .in("id", userIds);

  if (profilesError) throw profilesError;

  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  return members.map((member) => ({
    ...member,
    profiles: profileById.get(member.user_id) ?? null,
  }));
}

// ============================================================
// GET USER MEMBERSHIPS
// ============================================================
export async function getUserMemberships() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("organization_members")
    .select("role, organizations(id, name, slug, logo_url)")
    .eq("user_id", user.id);

  return data ?? [];
}
