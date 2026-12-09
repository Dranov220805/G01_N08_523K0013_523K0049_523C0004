import React from "react";
import {
  AppstoreOutlined,
  AuditOutlined,
  BookOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  SolutionOutlined,
  UserOutlined,
} from "@ant-design/icons";
import type { RoleName } from "./api";

export interface NavItemConfig {
  name: string;
  path: string;
  icon: React.ReactNode;
  allowedRoles?: RoleName[]; // undefined = any authenticated role
  description: string;
}

export interface NavCategoryConfig {
  categoryName: string;
  navItems: NavItemConfig[];
}

export const URS_NAV_CATEGORIES: NavCategoryConfig[] = [
  {
    categoryName: "Overview",
    navItems: [
      {
        name: "Security Dashboard",
        path: "/dashboard",
        icon: <AppstoreOutlined className="text-lg" />,
        description: "Active session roles, ACM summary & live policy verifier",
      },
    ],
  },
  {
    categoryName: "Academic Portals",
    navItems: [
      {
        name: "My Student Records",
        path: "/student",
        icon: <UserOutlined className="text-lg" />,
        allowedRoles: ["STUDENT"],
        description: "View own profile, enrollments, grades & update contact info",
      },
      {
        name: "Lecturer Grading",
        path: "/lecturer",
        icon: <BookOutlined className="text-lg" />,
        allowedRoles: ["LECTURER"],
        description: "Assigned course rosters & scoped grade management",
      },
      {
        name: "Registrar Office",
        path: "/registrar",
        icon: <SolutionOutlined className="text-lg" />,
        allowedRoles: ["REGISTRAR"],
        description: "Manage student records, enrollments & view transcripts",
      },
    ],
  },
  {
    categoryName: "Governance & Admin",
    navItems: [
      {
        name: "Security Audit Logs",
        path: "/audit",
        icon: <AuditOutlined className="text-lg" />,
        allowedRoles: ["SECURITY_AUDITOR"],
        description: "Read-only append-only audit trail & RBAC configuration",
      },
      {
        name: "User & Role Admin",
        path: "/admin",
        icon: <SettingOutlined className="text-lg" />,
        allowedRoles: ["SYSTEM_ADMIN"],
        description: "Manage user accounts, status & SoD-validated role assignments",
      },
    ],
  },
];

export function canAccessRoute(userRoles: readonly RoleName[], path: string): boolean {
  const cleanPath = path.replace(/\/$/, "") || "/";
  for (const cat of URS_NAV_CATEGORIES) {
    for (const item of cat.navItems) {
      if (item.path === cleanPath) {
        if (!item.allowedRoles || item.allowedRoles.length === 0) return true;
        return item.allowedRoles.some((r) => userRoles.includes(r));
      }
    }
  }
  return true;
}

export const ROLE_BADGE_COLOR: Record<
  RoleName,
  "primary" | "success" | "warning" | "info" | "error" | "dark"
> = {
  STUDENT: "info",
  LECTURER: "primary",
  REGISTRAR: "success",
  SECURITY_AUDITOR: "warning",
  SYSTEM_ADMIN: "dark",
};

export { SafetyCertificateOutlined };
