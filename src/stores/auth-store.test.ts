import { describe, it, expect, beforeEach } from "vitest";
import { useAuthStore } from "@/stores/auth-store";

describe("useAuthStore", () => {
  beforeEach(() => {
    // Reset store between tests
    useAuthStore.setState({
      activeOrgId: null,
      activeRole: null,
      sidebarCollapsed: false,
    });
  });

  it("has correct initial state", () => {
    const state = useAuthStore.getState();
    expect(state.activeOrgId).toBeNull();
    expect(state.activeRole).toBeNull();
    expect(state.sidebarCollapsed).toBe(false);
  });

  it("sets active org with role", () => {
    useAuthStore.getState().setActiveOrg("org-123", "manager");
    const state = useAuthStore.getState();
    expect(state.activeOrgId).toBe("org-123");
    expect(state.activeRole).toBe("manager");
  });

  it("clears active org", () => {
    useAuthStore.getState().setActiveOrg("org-123", "member");
    useAuthStore.getState().clearActiveOrg();
    const state = useAuthStore.getState();
    expect(state.activeOrgId).toBeNull();
    expect(state.activeRole).toBeNull();
  });

  it("toggles sidebar", () => {
    expect(useAuthStore.getState().sidebarCollapsed).toBe(false);
    useAuthStore.getState().toggleSidebar();
    expect(useAuthStore.getState().sidebarCollapsed).toBe(true);
    useAuthStore.getState().toggleSidebar();
    expect(useAuthStore.getState().sidebarCollapsed).toBe(false);
  });

  it("allows overwriting org selection", () => {
    useAuthStore.getState().setActiveOrg("org-1", "member");
    useAuthStore.getState().setActiveOrg("org-2", "org_admin");
    const state = useAuthStore.getState();
    expect(state.activeOrgId).toBe("org-2");
    expect(state.activeRole).toBe("org_admin");
  });
});
