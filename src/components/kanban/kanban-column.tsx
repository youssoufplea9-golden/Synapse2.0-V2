"use client";

import { KanbanCard } from "./kanban-card";
import { cn } from "@/lib/utils";
import { Plus } from "lucide-react";
import type { TaskWithAssignee } from "@/hooks/use-tasks";
import type { TaskStatus } from "@/types/database";

interface KanbanColumnProps {
  id: TaskStatus;
  label: string;
  color: string;
  tasks: TaskWithAssignee[];
  projectId: string;
  orgId: string;
  isDragOver: boolean;
  onDragStart: (taskId: string) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  onDragEnd: () => void;
}

export function KanbanColumn({
  id,
  label,
  color,
  tasks,
  isDragOver,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: KanbanColumnProps) {
  return (
    <div
      className={cn(
        "flex w-72 shrink-0 flex-col rounded-xl transition-colors",
        isDragOver && "bg-primary/5 ring-2 ring-primary/20 ring-inset"
      )}
      onDragOver={onDragOver}
      onDrop={(e) => {
        e.preventDefault();
        onDrop();
      }}
    >
      {/* Column header */}
      <div className="flex items-center gap-2 px-2 py-3">
        <div className={cn("h-2.5 w-2.5 rounded-full", color)} />
        <h3 className="text-sm font-semibold">{label}</h3>
        <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
          {tasks.length}
        </span>
      </div>

      {/* Task cards */}
      <div className="flex-1 space-y-2 px-1 pb-2 min-h-[200px]">
        {tasks.map((task) => (
          <KanbanCard
            key={task.id}
            task={task}
            onDragStart={() => onDragStart(task.id)}
            onDragEnd={onDragEnd}
          />
        ))}

        {/* Drop zone indicator */}
        {isDragOver && tasks.length === 0 && (
          <div className="flex h-20 items-center justify-center rounded-lg border-2 border-dashed border-primary/30 text-xs text-muted-foreground">
            Drop here
          </div>
        )}
      </div>

      {/* Add task button */}
      <button className="flex h-9 items-center gap-1.5 rounded-lg px-2 mx-1 mb-1 text-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors">
        <Plus className="h-3.5 w-3.5" />
        Add task
      </button>
    </div>
  );
}
