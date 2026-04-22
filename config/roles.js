export const ROLES = {
  SUPER_ADMIN: "super_admin",
  PROGRAM_COORDINATOR: "program_coordinator",
};

export const ADMIN_ROLES = [ROLES.SUPER_ADMIN, ROLES.PROGRAM_COORDINATOR];

export const ROLE_REDIRECTS = {
  [ROLES.SUPER_ADMIN]: "/super-admin/dashboard",
  [ROLES.PROGRAM_COORDINATOR]: "/admin/dashboard",
};
