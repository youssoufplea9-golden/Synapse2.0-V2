"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import {
  LayoutDashboard,
  Users,
  Settings,
  UploadCloud,
  History,
  Activity,
  Database,
  Info,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { AppRole } from "@/types/database";

interface SidebarProps {
  orgSlug: string;
  orgName: string;
  userRole: AppRole;
}

const navItems = [
  { label: "Dashboard", href: "", icon: LayoutDashboard, minRole: "guest" as AppRole },
  { label: "MRI Analysis", href: "/analysis", icon: UploadCloud, minRole: "guest" as AppRole },
  { label: "Analysis History", href: "/history", icon: History, minRole: "guest" as AppRole },
  { label: "Model Performance", href: "/models", icon: Activity, minRole: "guest" as AppRole },
  { label: "Datasets", href: "/datasets", icon: Database, minRole: "guest" as AppRole },
  { label: "About Synapse", href: "/about", icon: Info, minRole: "guest" as AppRole },
  { label: "Members", href: "/members", icon: Users, minRole: "member" as AppRole },
  { label: "Settings", href: "/settings", icon: Settings, minRole: "guest" as AppRole },
];

const roleWeights: Record<AppRole, number> = {
  super_admin: 100, org_admin: 80, manager: 60, member: 40, guest: 20,
};

export function Sidebar({ orgSlug, orgName, userRole }: SidebarProps) {
  const pathname = usePathname();
  const { sidebarCollapsed, toggleSidebar } = useAuthStore();

  const filteredItems = navItems.filter(
    (item) => roleWeights[userRole] >= roleWeights[item.minRole]
  );

  return (
    <motion.aside
      animate={{ width: sidebarCollapsed ? 72 : 260 }}
      transition={{ duration: 0.2, ease: "easeInOut" }}
      className="relative flex h-screen flex-col border-r bg-sidebar text-sidebar-foreground"
    >
      {/* Header */}
      <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground text-sm font-bold">
          {orgName[0]?.toUpperCase() ?? "S"}
        </div>
        <AnimatePresence>
          {!sidebarCollapsed && (
            <motion.span
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: "auto" }}
              exit={{ opacity: 0, width: 0 }}
              className="truncate text-sm font-semibold"
            >
              {orgName}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4 scrollbar-thin">
        {filteredItems.map((item) => {
          const href = `/${orgSlug}${item.href}`;
          const isActive = item.href === ""
            ? pathname === `/${orgSlug}`
            : pathname.startsWith(href);

          return (
            <Link
              key={item.label}
              href={href}
              className={cn(
                "flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-all",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <AnimatePresence>
                {!sidebarCollapsed && (
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="truncate"
                  >
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>
              {isActive && (
                <motion.div
                  layoutId="sidebar-indicator"
                  className="absolute left-0 h-6 w-1 rounded-r-full bg-primary"
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <div className="border-t border-sidebar-border p-3">
        <button
          onClick={toggleSidebar}
          className="flex h-9 w-full items-center justify-center rounded-lg text-muted-foreground hover:bg-accent transition-colors"
        >
          {sidebarCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>
    </motion.aside>
  );
}
