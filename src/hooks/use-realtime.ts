"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";

/**
 * Subscribes to Supabase Realtime changes on a table,
 * automatically invalidating TanStack Query caches when data changes.
 *
 * Usage:
 *   useRealtimeSubscription("tasks", `project_id=eq.${projectId}`, ["tasks", projectId]);
 */
export function useRealtimeSubscription(
  table: string,
  filter: string,
  queryKey: string[]
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`realtime:${table}:${filter}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          filter,
        },
        (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
          // Invalidate the query to trigger a refetch
          queryClient.invalidateQueries({ queryKey });

          // For optimistic UI, we could also update the cache directly:
          if (payload.eventType === "INSERT" || payload.eventType === "UPDATE") {
            // Emit a custom event for components that want granular updates
            window.dispatchEvent(
              new CustomEvent("synapse:realtime", {
                detail: { table, event: payload.eventType, record: payload.new },
              })
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [table, filter, queryKey, queryClient]);
}

/**
 * Subscribe to notification changes for the current user.
 */
export function useRealtimeNotifications(userId: string) {
  useRealtimeSubscription(
    "notifications",
    `user_id=eq.${userId}`,
    ["notifications", userId]
  );
}

/**
 * Subscribe to task changes within a project.
 */
export function useRealtimeTasks(projectId: string) {
  useRealtimeSubscription(
    "tasks",
    `project_id=eq.${projectId}`,
    ["tasks", projectId]
  );
}

/**
 * Subscribe to comment changes on a task.
 */
export function useRealtimeComments(taskId: string) {
  useRealtimeSubscription(
    "task_comments",
    `task_id=eq.${taskId}`,
    ["comments", taskId]
  );
}
