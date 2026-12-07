export type AdminRoleType = "ADMIN" | "OWNER" | "MANAGER" | "SUPPORT" | "ANALYST" | "CUSTOMER";

export type AdminCapability =
  | "read"
  | "catalogue.write"
  | "orders.write"
  | "users.write"
  | "marketing.write"
  | "roles.write"
  | "settings.write";

export const ALLOWED_ADMIN_ROLES: readonly string[] = [
  "ADMIN",
  "OWNER",
  "MANAGER",
  "SUPPORT",
  "ANALYST",
];

export function isAdminRole(role: string | undefined | null): boolean {
  return Boolean(role && ALLOWED_ADMIN_ROLES.includes(role));
}

export function hasAdminCapability(
  role: string | undefined | null,
  capability: AdminCapability
): boolean {
  if (!role || !isAdminRole(role)) return false;
  if (role === "ADMIN" || role === "OWNER") return true;

  switch (role) {
    case "MANAGER":
      return (
        capability === "read" ||
        capability === "catalogue.write" ||
        capability === "orders.write" ||
        capability === "users.write" ||
        capability === "marketing.write"
      );
    case "SUPPORT":
      return (
        capability === "read" ||
        capability === "orders.write" ||
        capability === "users.write"
      );
    case "ANALYST":
      return capability === "read";
    default:
      return false;
  }
}

export function canManageCatalogue(role: string | undefined | null): boolean {
  return hasAdminCapability(role, "catalogue.write");
}

export function canManageOrders(role: string | undefined | null): boolean {
  return hasAdminCapability(role, "orders.write");
}

export function canManageUsers(role: string | undefined | null): boolean {
  return hasAdminCapability(role, "users.write");
}

export function canManageMarketing(role: string | undefined | null): boolean {
  return hasAdminCapability(role, "marketing.write");
}

export function canManageRolesAndSettings(role: string | undefined | null): boolean {
  return hasAdminCapability(role, "roles.write");
}

export function isReadOnlyAnalyst(role: string | undefined | null): boolean {
  return role === "ANALYST";
}
