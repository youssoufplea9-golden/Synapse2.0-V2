"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useRealtimeTasks } from "@/hooks/use-realtime";
import { moveTask } from "@/actions/projects";
import { toast } from "sonner";
import type { TaskStatus } from "@/types/database";

export interface TaskWithAssignee {
  id: string;
  project_id: string;
  org_id: string;
  sprint_id: string | null;
  parent_task_id: string | null;
  identifier: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: string;
  assignee_id: string | null;
  reporter_id: string | null;
  position: number;
  estimated_points: number | null;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  profiles: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

/**
 * Fetches project tasks and their assignee profiles with realtime refresh.
 */
export function useProjectTasks(projectId: string) {
  // Subscribe to realtime changes
  useRealtimeTasks(projectId);

  return useQuery({
    queryKey: ["tasks", projectId],
    queryFn: async (): Promise<TaskWithAssignee[]> => {
      const supabase = createClient();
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
    },
    staleTime: 30 * 1000,
  });
}

/**
 * Optimistic task move mutation for Kanban drag-and-drop.
 * Updates the UI immediately, then syncs with the server.
 */
export function useMoveTask(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { taskId: string; status: TaskStatus; position: number }) => {
      return moveTask(input);
    },

    // Optimistic update: move the task in the cache immediately
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ["tasks", projectId] });

      const previousTasks = queryClient.getQueryData<TaskWithAssignee[]>(["tasks", projectId]);

      queryClient.setQueryData<TaskWithAssignee[]>(["tasks", projectId], (old) => {
        if (!old) return old;
        return old.map((task) =>
          task.id === input.taskId
            ? { ...task, status: input.status, position: input.position }
            : task
        );
      });

      return { previousTasks };
    },

    // Rollback on error
    onError: (_err, _input, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(["tasks", projectId], context.previousTasks);
      }
      toast.error("Failed to move task. Changes reverted.");
    },

    // Refetch after success to ensure consistency
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
    },
  });
}

/**
 * Groups tasks by status for Kanban board rendering.
 */
export function groupTasksByStatus(tasks: TaskWithAssignee[]) {
  const columns: Record<TaskStatus, TaskWithAssignee[]> = {
    backlog: [],
    todo: [],
    in_progress: [],
    in_review: [],
    done: [],
    cancelled: [],
  };

  for (const task of tasks) {
    columns[task.status]?.push(task);
  }

  // Sort each column by position
  for (const status of Object.keys(columns) as TaskStatus[]) {
    columns[status]?.sort((a, b) => a.position - b.position);
  }

  return columns;
}
