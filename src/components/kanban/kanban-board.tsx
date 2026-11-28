"use client";

import { useState, useRef } from "react";
import { KanbanColumn } from "./kanban-column";
import { useProjectTasks, useMoveTask, groupTasksByStatus } from "@/hooks/use-tasks";
import { Loader2 } from "lucide-react";
import type { TaskStatus } from "@/types/database";

const COLUMNS: { id: TaskStatus; label: string; color: string }[] = [
  { id: "backlog", label: "Backlog", color: "bg-slate-500" },
  { id: "todo", label: "To Do", color: "bg-blue-500" },
  { id: "in_progress", label: "In Progress", color: "bg-amber-500" },
  { id: "in_review", label: "In Review", color: "bg-purple-500" },
  { id: "done", label: "Done", color: "bg-emerald-500" },
];

export function KanbanBoard({ projectId, orgId }: { projectId: string; orgId: string }) {
  const { data: tasks, isLoading, error } = useProjectTasks(projectId);
  const moveTaskMutation = useMoveTask(projectId);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const dragOverColumn = useRef<TaskStatus | null>(null);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-6 text-center">
        <p className="text-sm text-destructive">Failed to load tasks: {error.message}</p>
      </div>
    );
  }

  const grouped = groupTasksByStatus(tasks ?? []);

  function handleDragStart(taskId: string) {
    setDraggedTaskId(taskId);
  }

  function handleDragOver(e: React.DragEvent, status: TaskStatus) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    dragOverColumn.current = status;
  }

  function handleDrop(status: TaskStatus) {
    if (!draggedTaskId) return;

    const currentTasks = grouped[status] ?? [];
    const position = currentTasks.length; // Drop at end

    moveTaskMutation.mutate({
      taskId: draggedTaskId,
      status,
      position,
    });

    setDraggedTaskId(null);
    dragOverColumn.current = null;
  }

  function handleDragEnd() {
    setDraggedTaskId(null);
    dragOverColumn.current = null;
  }

  return (
    <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin">
      {COLUMNS.map((column) => (
        <KanbanColumn
          key={column.id}
          id={column.id}
          label={column.label}
          color={column.color}
          tasks={grouped[column.id] ?? []}
          projectId={projectId}
          orgId={orgId}
          isDragOver={dragOverColumn.current === column.id && draggedTaskId !== null}
          onDragStart={handleDragStart}
          onDragOver={(e) => handleDragOver(e, column.id)}
          onDrop={() => handleDrop(column.id)}
          onDragEnd={handleDragEnd}
        />
      ))}
    </div>
  );
}
