"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn, getInitials } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { AppRole } from "@/types/database";

interface OrgMembership {
  role: AppRole;
  organizations: {
    id: string;
    name: string;
    slug: string;
    logo_url: string | null;
  } | null;
}

export function OrgSwitcher({
  memberships,
  currentSlug,
}: {
  memberships: OrgMembership[];
  currentSlug: string;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { setActiveOrg } = useAuthStore();

  const current = memberships.find((m) => m.organizations?.slug === currentSlug);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex h-10 w-full items-center gap-3 rounded-lg border bg-background px-3 text-sm hover:bg-accent transition-colors"
      >
        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-primary/10 text-primary text-xs font-bold">
          {getInitials(current?.organizations?.name)}
        </div>
        <span className="flex-1 truncate text-left font-medium">
          {current?.organizations?.name ?? "Select workspace"}
        </span>
        <ChevronsUpDown className="h-4 w-4 text-muted-foreground" />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.15 }}
              className="absolute left-0 top-12 z-50 w-full rounded-lg border bg-popover p-1 shadow-lg"
            >
              {memberships.map((m) => {
                const org = m.organizations;
                if (!org) return null;
                const isActive = org.slug === currentSlug;

                return (
                  <button
                    key={org.id}
                    onClick={() => {
                      setActiveOrg(org.id, m.role);
                      setOpen(false);
                      router.push(`/${org.slug}`);
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-md px-2 py-2 text-sm transition-colors",
                      isActive ? "bg-accent" : "hover:bg-accent"
                    )}
                  >
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-primary/10 text-primary text-xs font-bold">
                      {getInitials(org.name)}
                    </div>
                    <div className="flex-1 text-left">
                      <p className="font-medium truncate">{org.name}</p>
                      <p className="text-xs text-muted-foreground">{m.role.replace("_", " ")}</p>
                    </div>
                    {isActive && <Check className="h-4 w-4 text-primary" />}
                  </button>
                );
              })}

              <div className="border-t mt-1 pt-1">
                <Link
                  href="/dashboard/new-org"
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                >
                  <Plus className="h-4 w-4" />
                  Create workspace
                </Link>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
