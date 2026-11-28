import { cn } from "@/lib/utils";
import type { AppRole } from "@/types/database";
import { Shield, Crown, Briefcase, User, Eye } from "lucide-react";

const roleConfig: Record<AppRole, { label: string; color: string; icon: typeof Shield }> = {
  super_admin: { label: "Super Admin", color: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20", icon: Crown },
  org_admin: { label: "Admin", color: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20", icon: Shield },
  manager: { label: "Manager", color: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20", icon: Briefcase },
  member: { label: "Member", color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20", icon: User },
  guest: { label: "Guest", color: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20", icon: Eye },
};

export function RoleBadge({ role, size = "sm" }: { role: AppRole; size?: "sm" | "md" }) {
  const config = roleConfig[role];
  const Icon = config.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium",
        config.color,
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm"
      )}
    >
      <Icon className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} />
      {config.label}
    </span>
  );
}
