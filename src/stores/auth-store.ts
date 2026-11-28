import { create } from "zustand";
import type { AppRole } from "@/types/database";

interface AuthState {
  /** Currently active organization ID */
  activeOrgId: string | null;
  /** User's role in the active organization */
  activeRole: AppRole | null;
  /** Whether the sidebar is collapsed */
  sidebarCollapsed: boolean;
  /** Set the active organization */
  setActiveOrg: (orgId: string, role: AppRole) => void;
  /** Clear the active organization */
  clearActiveOrg: () => void;
  /** Toggle sidebar */
  toggleSidebar: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  activeOrgId: null,
  activeRole: null,
  sidebarCollapsed: false,

  setActiveOrg: (orgId, role) => set({ activeOrgId: orgId, activeRole: role }),
  clearActiveOrg: () => set({ activeOrgId: null, activeRole: null }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
}));
