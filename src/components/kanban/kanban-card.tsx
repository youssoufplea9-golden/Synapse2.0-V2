"use client";

import { cn, getInitials, formatRelativeTime } from "@/lib/utils";
import { Calendar, MessageSquare, Zap } from "lucide-react";
import { motion } from "framer-motion";
import type { TaskWithAssignee } from "@/hooks/use-tasks";

const priorityConfig = {
  urgent: { label: "Urgent", color: "bg-red-500", textColor: "text-red-600" },
  high: { label: "High", color: "bg-orange-500", textColor: "text-orange-600" },
  medium: { label: "Medium", color: "bg-amber-500", textColor: "text-amber-600" },
  low: { label: "Low", color: "bg-blue-500", textColor: "text-blue-600" },
  none: { label: "", color: "", textColor: "" },
};

interface KanbanCardProps {
  task: TaskWithAssignee;
  onDragStart: () => void;
  onDragEnd: () => void;
}

export function KanbanCard({ task, onDragStart, onDragEnd }: KanbanCardProps) {
  const priority = priorityConfig[task.priority as keyof typeof priorityConfig] ?? priorityConfig.none;

  return (
    <motion.div
      layout
      layoutId={task.id}
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      draggable
      onDragStart={(e) => {
        // Set drag data for HTML5 DnD
        (e as unknown as React.DragEvent).dataTransfer?.setData("text/plain", task.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={cn(
        "group cursor-grab rounded-lg border bg-card p-3 shadow-sm",
        "hover:shadow-md hover:border-primary/30 transition-all",
        "active:cursor-grabbing active:shadow-lg active:scale-[1.02]"
      )}
    >
      {/* Identifier + Priority */}
      <div className="flex items-center gap-2 mb-1.5">
        <span className="text-xs font-mono text-muted-foreground">{task.identifier}</span>
        {priority.label && (
          <span className="flex items-center gap-1">
            <div className={cn("h-1.5 w-1.5 rounded-full", priority.color)} />
            <span className={cn("text-[10px] font-medium", priority.textColor)}>{priority.label}</span>
          </span>
        )}
      </div>

      {/* Title */}
      <p className="text-sm font-medium leading-snug line-clamp-2 group-hover:text-primary transition-colors">
        {task.title}
      </p>

      {/* Metadata row */}
      <div className="flex items-center gap-3 mt-2.5 text-muted-foreground">
        {/* Points */}
        {task.estimated_points != null && (
          <span className="flex items-center gap-1 text-[10px]">
            <Zap className="h-3 w-3" />
            {task.estimated_points}
          </span>
        )}

        {/* Due date */}
        {task.due_date && (
          <span className="flex items-center gap-1 text-[10px]">
            <Calendar className="h-3 w-3" />
            {new Date(task.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </span>
        )}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Assignee avatar */}
        {task.profiles && (
          <div
            className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary text-[10px] font-medium ring-2 ring-card"
            title={task.profiles.full_name ?? "Unassigned"}
          >
            {task.profiles.avatar_url ? (
              <img src={task.profiles.avatar_url} alt="" className="h-6 w-6 rounded-full object-cover" />
            ) : (
              getInitials(task.profiles.full_name)
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
