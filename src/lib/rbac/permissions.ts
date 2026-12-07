import type { MemberRole } from "@prisma/client";

export type Permission =
  | "pos.access"
  | "pos.checkout"
  | "pos.void_sale"
  | "inventory.view"
  | "inventory.manage"
  | "inventory.opname"
  | "attendance.clock_self"
  | "attendance.kiosk_terminal"
  | "attendance.view_all"
  | "report.view_sales"
  | "report.view_profit_hpp"
  | "report.export"
  | "settings.billing_and_team"
  | "outlet.manage";

const ROLE_PERMISSIONS: Record<MemberRole, readonly Permission[]> = {
  OWNER: [
    "pos.access",
    "pos.checkout",
    "pos.void_sale",
    "inventory.view",
    "inventory.manage",
    "inventory.opname",
    "attendance.clock_self",
    "attendance.kiosk_terminal",
    "attendance.view_all",
    "report.view_sales",
    "report.view_profit_hpp",
    "report.export",
    "settings.billing_and_team",
    "outlet.manage",
  ],
  MANAGER: [
    "pos.access",
    "pos.checkout",
    "pos.void_sale",
    "inventory.view",
    "inventory.manage",
    "inventory.opname",
    "attendance.clock_self",
    "attendance.kiosk_terminal",
    "attendance.view_all",
    "report.view_sales",
    "report.view_profit_hpp",
    "report.export",
  ],
  CASHIER: [
    "pos.access",
    "pos.checkout",
    "inventory.view",
    "attendance.clock_self",
    "attendance.kiosk_terminal",
    "report.view_sales",
  ],
  WAREHOUSE: [
    "inventory.view",
    "inventory.manage",
    "inventory.opname",
    "attendance.clock_self",
  ],
};

export function hasPermission(role: MemberRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function getRoleLabel(role: MemberRole): string {
  switch (role) {
    case "OWNER":
      return "Owner";
    case "MANAGER":
      return "Manager";
    case "CASHIER":
      return "Kasir";
    case "WAREHOUSE":
      return "Staff Gudang";
  }
}
