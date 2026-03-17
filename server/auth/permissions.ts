import { SystemRole } from "@prisma/client";

// ─────────────────────────────────────────────────────────────
// Permission types
// ─────────────────────────────────────────────────────────────

export type Resource =
  | "reservations"
  | "check_in_out"
  | "guests"
  | "folio"
  | "void_comp"
  | "housekeeping"
  | "fb_orders"
  | "maintenance"
  | "inventory"
  | "night_audit"
  | "reports"
  | "settings"
  | "staff"
  | "rooms"
  | "spa"
  | "events";

export type Action =
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "approve"
  | "override"
  | "run"
  | "assign_self"
  | "post";

export type PermissionMatrix = Partial<Record<Action, boolean>>;
export type RolePermissions = Partial<Record<Resource, PermissionMatrix>>;
export type AllPermissions = Record<SystemRole, RolePermissions>;

// ─────────────────────────────────────────────────────────────
// Role hierarchy (higher = more access)
// ─────────────────────────────────────────────────────────────

export const ROLE_LEVELS: Record<SystemRole, number> = {
  SUPER_ADMIN: 100,
  RESORT_MANAGER: 90,
  ACCOUNTANT: 70,
  FRONT_DESK: 60,
  FB_MANAGER: 55,
  HOUSEKEEPING_SUPERVISOR: 50,
  MAINTENANCE_MANAGER: 50,
  FB_STAFF: 40,
  HOUSEKEEPING_STAFF: 40,
  MAINTENANCE_STAFF: 40,
  GUEST: 10,
};

// ─────────────────────────────────────────────────────────────
// Default Permissions Matrix
// ─────────────────────────────────────────────────────────────

export const RMS_PERMISSIONS: AllPermissions = {
  SUPER_ADMIN: {
    reservations: { view: true, create: true, edit: true, delete: true, approve: true },
    check_in_out: { view: true, create: true, edit: true },
    guests: { view: true, create: true, edit: true, delete: true },
    folio: { view: true, create: true, edit: true, post: true, override: true },
    void_comp: { view: true, approve: true, override: true },
    housekeeping: { view: true, create: true, edit: true, assign_self: true, approve: true },
    fb_orders: { view: true, create: true, edit: true, delete: true },
    maintenance: { view: true, create: true, edit: true, approve: true },
    inventory: { view: true, create: true, edit: true, delete: true, approve: true },
    night_audit: { view: true, run: true, override: true },
    reports: { view: true },
    settings: { view: true, edit: true },
    staff: { view: true, create: true, edit: true, delete: true },
    rooms: { view: true, create: true, edit: true, delete: true },
    spa: { view: true, create: true, edit: true },
    events: { view: true, create: true, edit: true, approve: true },
  },

  RESORT_MANAGER: {
    reservations: { view: true, create: true, edit: true, delete: true, approve: true },
    check_in_out: { view: true, create: true, edit: true },
    guests: { view: true, create: true, edit: true },
    folio: { view: true, create: true, edit: true, post: true, override: true },
    void_comp: { view: true, approve: true },
    housekeeping: { view: true, create: true, edit: true, assign_self: true },
    fb_orders: { view: true, create: true, edit: true },
    maintenance: { view: true, create: true, edit: true, approve: true },
    inventory: { view: true, create: true, edit: true, approve: true },
    night_audit: { view: true, run: true },
    reports: { view: true },
    settings: { view: true, edit: true },
    staff: { view: true, create: true, edit: true },
    rooms: { view: true, create: true, edit: true },
    spa: { view: true, create: true, edit: true },
    events: { view: true, create: true, edit: true, approve: true },
  },

  FRONT_DESK: {
    reservations: { view: true, create: true, edit: true },
    check_in_out: { view: true, create: true, edit: true },
    guests: { view: true, create: true, edit: true },
    folio: { view: true, post: true },
    void_comp: { create: true }, // can request, not approve
    housekeeping: { view: true },
    fb_orders: { view: true },
    maintenance: { view: true, create: true },
    inventory: {},
    night_audit: {},
    reports: { view: true },
    settings: {},
    staff: {},
    rooms: { view: true },
    spa: { view: true, create: true },
    events: { view: true, create: true },
  },

  HOUSEKEEPING_SUPERVISOR: {
    reservations: { view: true },
    check_in_out: {},
    guests: { view: true },
    folio: {},
    void_comp: {},
    housekeeping: { view: true, create: true, edit: true, assign_self: true, approve: true },
    fb_orders: {},
    maintenance: { view: true, create: true },
    inventory: { view: true },
    night_audit: {},
    reports: { view: true },
    settings: {},
    staff: {},
    rooms: { view: true, edit: true },
    spa: {},
    events: {},
  },

  HOUSEKEEPING_STAFF: {
    reservations: {},
    check_in_out: {},
    guests: {},
    folio: {},
    void_comp: {},
    housekeeping: { view: true, edit: true, assign_self: true },
    fb_orders: {},
    maintenance: { view: true, create: true },
    inventory: {},
    night_audit: {},
    reports: {},
    settings: {},
    staff: {},
    rooms: { view: true },
    spa: {},
    events: {},
  },

  FB_MANAGER: {
    reservations: { view: true },
    check_in_out: {},
    guests: { view: true },
    folio: { view: true, post: true },
    void_comp: { create: true },
    housekeeping: {},
    fb_orders: { view: true, create: true, edit: true, delete: true, approve: true },
    maintenance: { view: true, create: true },
    inventory: { view: true, create: true, edit: true },
    night_audit: {},
    reports: { view: true },
    settings: {},
    staff: {},
    rooms: {},
    spa: {},
    events: { view: true },
  },

  FB_STAFF: {
    reservations: {},
    check_in_out: {},
    guests: {},
    folio: { post: true },
    void_comp: {},
    housekeeping: {},
    fb_orders: { view: true, create: true, edit: true },
    maintenance: { create: true },
    inventory: {},
    night_audit: {},
    reports: {},
    settings: {},
    staff: {},
    rooms: {},
    spa: {},
    events: {},
  },

  MAINTENANCE_MANAGER: {
    reservations: { view: true },
    check_in_out: {},
    guests: {},
    folio: {},
    void_comp: {},
    housekeeping: { view: true },
    fb_orders: {},
    maintenance: { view: true, create: true, edit: true, approve: true, assign_self: true },
    inventory: { view: true, create: true, edit: true, approve: true },
    night_audit: {},
    reports: { view: true },
    settings: {},
    staff: {},
    rooms: { view: true, edit: true },
    spa: {},
    events: {},
  },

  MAINTENANCE_STAFF: {
    reservations: {},
    check_in_out: {},
    guests: {},
    folio: {},
    void_comp: {},
    housekeeping: {},
    fb_orders: {},
    maintenance: { view: true, edit: true, assign_self: true },
    inventory: { view: true },
    night_audit: {},
    reports: {},
    settings: {},
    staff: {},
    rooms: { view: true },
    spa: {},
    events: {},
  },

  ACCOUNTANT: {
    reservations: { view: true },
    check_in_out: { view: true },
    guests: { view: true },
    folio: { view: true, create: true, edit: true, post: true },
    void_comp: { view: true, approve: true },
    housekeeping: {},
    fb_orders: { view: true },
    maintenance: { view: true },
    inventory: { view: true, create: true, edit: true, approve: true },
    night_audit: { view: true, run: true },
    reports: { view: true },
    settings: { view: true },
    staff: { view: true },
    rooms: { view: true },
    spa: { view: true },
    events: { view: true },
  },

  GUEST: {
    reservations: { view: true },
    check_in_out: {},
    guests: {},
    folio: { view: true },
    void_comp: {},
    housekeeping: {},
    fb_orders: { create: true },
    maintenance: { create: true },
    inventory: {},
    night_audit: {},
    reports: {},
    settings: {},
    staff: {},
    rooms: {},
    spa: { view: true, create: true },
    events: { view: true },
  },
};

// ─────────────────────────────────────────────────────────────
// Permission check helper
// ─────────────────────────────────────────────────────────────

export function hasPermission(
  role: SystemRole,
  resource: Resource,
  action: Action
): boolean {
  if (role === "SUPER_ADMIN") return true;
  return RMS_PERMISSIONS[role]?.[resource]?.[action] === true;
}

export function getPermissions(role: SystemRole): RolePermissions {
  return RMS_PERMISSIONS[role] ?? {};
}
