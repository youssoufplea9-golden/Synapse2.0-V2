"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { createProjectSchema, createTaskSchema, updateTaskSchema, moveTaskSchema } from "@/lib/validations/schemas";
import type { Database, TaskStatus } from "@/types/database";

export type ActionResult = { error?: string; success?: string };

// ============================================================
// CREATE PROJECT
// ============================================================
export async function createProject(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = createProjectSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || "",
    identifier: formData.get("identifier"),
    teamId: formData.get("teamId") || null,
    leadId: formData.get("leadId") || null,
    orgId: formData.get("orgId"),
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "You must be signed in to create a project." };

  const { error } = await supabase.from("projects").insert({
    name: parsed.data.name,
    description: parsed.data.description ?? null,
    identifier: parsed.data.identifier,
    org_id: parsed.data.orgId,
    team_id: parsed.data.teamId ?? null,
    lead_id: parsed.data.leadId ?? null,
    created_by: user.id,
    status: "active",
  });

  if (error) {
    if (error.message.includes("projects_identifier_unique")) {
      return { error: "A project with this identifier already exists." };
    }
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: "Project created." };
}

// ============================================================
// UPDATE PROJECT
// ============================================================
export async function updateProject(
  projectId: string,
  formData: FormData
): Promise<ActionResult> {
  const supabase = await createClient();
  const updates: Database["public"]["Tables"]["projects"]["Update"] = {};
  const name = formData.get("name");
  const description = formData.get("description");
  const status = formData.get("status");
  const leadId = formData.get("leadId");

  if (typeof name === "string" && name.trim()) updates.name = name.trim();
  if (typeof description === "string") updates.description = description;
  if (status === "active" || status === "paused" || status === "completed" || status === "archived") {
    updates.status = status;
  }
  if (typeof leadId === "string") updates.lead_id = leadId || null;

  const { error } = await supabase.from("projects").update(updates).eq("id", projectId);

  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { success: "Project updated." };
}

// ============================================================
// GET ORG PROJECTS
// ============================================================
export async function getOrgProjects(orgId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("org_id", orgId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

// ============================================================
// CREATE TASK
// ============================================================
export async function createTask(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = createTaskSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") || "",
    status: formData.get("status") || "backlog",
    priority: formData.get("priority") || "none",
    projectId: formData.get("projectId"),
    sprintId: formData.get("sprintId") || null,
    assigneeId: formData.get("assigneeId") || null,
    parentTaskId: formData.get("parentTaskId") || null,
    estimatedPoints: formData.get("estimatedPoints") ? Number(formData.get("estimatedPoints")) : null,
    dueDate: formData.get("dueDate") || null,
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "You must be signed in to create a task." };

  // Get max position for the target status column
  const { data: lastTask } = await supabase
    .from("tasks")
    .select("position")
    .eq("project_id", parsed.data.projectId)
    .eq("status", parsed.data.status)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("tasks").insert({
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    status: parsed.data.status,
    priority: parsed.data.priority,
    project_id: parsed.data.projectId,
    sprint_id: parsed.data.sprintId ?? null,
    assignee_id: parsed.data.assigneeId ?? null,
    parent_task_id: parsed.data.parentTaskId ?? null,
    estimated_points: parsed.data.estimatedPoints ?? null,
    due_date: parsed.data.dueDate ?? null,
    reporter_id: user.id,
    position: (lastTask?.position ?? -1) + 1,
  });

  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { success: "Task created." };
}

// ============================================================
// UPDATE TASK
// ============================================================
export async function updateTask(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const taskId = formData.get("taskId");
  if (typeof taskId !== "string" || !taskId) return { error: "Task ID required" };

  const stringValue = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : undefined;
  };
  const pointsValue = stringValue("estimated_points");
  const parsed = updateTaskSchema.safeParse({
    taskId,
    title: stringValue("title"),
    description: stringValue("description"),
    status: stringValue("status"),
    priority: stringValue("priority"),
    assigneeId: stringValue("assignee_id") || (formData.has("assignee_id") ? null : undefined),
    sprintId: stringValue("sprint_id") || (formData.has("sprint_id") ? null : undefined),
    estimatedPoints: pointsValue === undefined ? undefined : pointsValue === "" ? null : Number(pointsValue),
    dueDate: stringValue("due_date") || (formData.has("due_date") ? null : undefined),
  });
  if (!parsed.success) return { error: parsed.error.errors[0]?.message ?? "Invalid task details." };

  const supabase = await createClient();
  const updates: Database["public"]["Tables"]["tasks"]["Update"] = {};
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.description !== undefined) updates.description = parsed.data.description;
  if (parsed.data.status !== undefined) updates.status = parsed.data.status;
  if (parsed.data.priority !== undefined) updates.priority = parsed.data.priority;
  if (parsed.data.assigneeId !== undefined) updates.assignee_id = parsed.data.assigneeId;
  if (parsed.data.sprintId !== undefined) updates.sprint_id = parsed.data.sprintId;
  if (parsed.data.estimatedPoints !== undefined) updates.estimated_points = parsed.data.estimatedPoints;
  if (parsed.data.dueDate !== undefined) updates.due_date = parsed.data.dueDate;

  const { error } = await supabase.from("tasks").update(updates).eq("id", parsed.data.taskId);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { success: "Task updated." };
}

// ============================================================
// MOVE TASK (Kanban drag-and-drop)
// ============================================================
export async function moveTask(input: {
  taskId: string;
  status: TaskStatus;
  position: number;
}): Promise<ActionResult> {
  const parsed = moveTaskSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.errors[0]?.message ?? "Invalid" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .update({ status: parsed.data.status, position: parsed.data.position })
    .eq("id", parsed.data.taskId);

  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { success: "Task moved." };
}

// ============================================================
// GET PROJECT TASKS
// ============================================================
export async function getProjectTasks(projectId: string) {
  const supabase = await createClient();
  const { data: tasks, error: tasksError } = await supabase
    .from("tasks")
    .select("*")
    .eq("project_id", projectId)
    .order("position", { ascending: true });

  if (tasksError) throw tasksError;
  if (!tasks?.length) return [];

  const assigneeIds = [...new Set(tasks.flatMap((task) => task.assignee_id ? [task.assignee_id] : []))];
  if (!assigneeIds.length) return tasks.map((task) => ({ ...task, profiles: null }));

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, full_name, avatar_url")
    .in("id", assigneeIds);
  if (profilesError) throw profilesError;

  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  return tasks.map((task) => ({
    ...task,
    profiles: task.assignee_id ? profileById.get(task.assignee_id) ?? null : null,
  }));
}
