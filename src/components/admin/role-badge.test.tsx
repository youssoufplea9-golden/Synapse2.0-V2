import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { RoleBadge } from "@/components/admin/role-badge";
import type { AppRole } from "@/types/database";

describe("RoleBadge", () => {
  const roles: AppRole[] = ["super_admin", "org_admin", "manager", "member", "guest"];

  it.each(roles)("renders badge for role: %s", (role) => {
    render(<RoleBadge role={role} />);
    const badge = screen.getByText(
      role === "super_admin" ? "Super Admin" :
      role === "org_admin" ? "Admin" :
      role === "manager" ? "Manager" :
      role === "member" ? "Member" : "Guest"
    );
    expect(badge).toBeInTheDocument();
  });

  it("renders small size by default", () => {
    const { container } = render(<RoleBadge role="member" />);
    const badge = container.firstChild as HTMLElement;
    expect(badge.className).toContain("text-xs");
  });

  it("renders medium size when specified", () => {
    const { container } = render(<RoleBadge role="member" size="md" />);
    const badge = container.firstChild as HTMLElement;
    expect(badge.className).toContain("text-sm");
  });

  it("applies correct color for org_admin", () => {
    const { container } = render(<RoleBadge role="org_admin" />);
    const badge = container.firstChild as HTMLElement;
    expect(badge.className).toContain("amber");
  });

  it("applies correct color for member", () => {
    const { container } = render(<RoleBadge role="member" />);
    const badge = container.firstChild as HTMLElement;
    expect(badge.className).toContain("emerald");
  });

  it("applies correct color for guest", () => {
    const { container } = render(<RoleBadge role="guest" />);
    const badge = container.firstChild as HTMLElement;
    expect(badge.className).toContain("slate");
  });
});
