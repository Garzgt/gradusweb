export const ROLES = {
  SUPER_ADMIN: "super_admin",
};

export const ADMIN_ROLES = [ROLES.SUPER_ADMIN];

export const ROLE_REDIRECTS = {
  [ROLES.SUPER_ADMIN]: "/super-admin/dashboard",
};
