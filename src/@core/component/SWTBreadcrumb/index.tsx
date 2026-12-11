"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export interface BreadcrumbItem {
  title: string;
  path?: string;
}

interface SWTBreadcrumbProps {
  items?: BreadcrumbItem[];
  className?: string;
}

const ChevronRightIcon = () => (
  <svg className="w-3 h-3 text-slate-300 dark:text-slate-600 mx-2 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
  </svg>
);

export default function SWTBreadcrumb({ items, className = "" }: SWTBreadcrumbProps) {
  const pathname = usePathname();

  // Automatic breadcrumbs mapping if custom items not provided
  const getDefaultBreadcrumbs = (): BreadcrumbItem[] => {
    if (pathname.includes("/mentor_activity")) {
      return [
        { title: "Trang chủ", path: "/team_management" },
        { title: "Tìm Mentor" },
      ];
    }
    if (pathname.includes("/team_management")) {
      return [
        { title: "Trang chủ", path: "/team_management" },
        { title: "Quản lý Đội thi & Trạm" },
      ];
    }
    if (pathname.includes("/team_setup")) {
      return [
        { title: "Trang chủ", path: "/team_management" },
        { title: "Cấu hình Đội thi" },
      ];
    }
    if (pathname.includes("/station_management")) {
      return [
        { title: "Trang chủ", path: "/team_management" },
        { title: "Quản lý Trạm chơi" },
      ];
    }
    return [
      { title: "Trang chủ", path: "/team_management" },
      { title: "Hệ thống" },
    ];
  };

  const breadcrumbList = items || getDefaultBreadcrumbs();

  return (
    <nav className={`flex items-center text-xs font-semibold text-slate-500 dark:text-slate-400 mb-4 ${className}`} aria-label="Breadcrumb">
      <ol className="inline-flex items-center flex-wrap">
        {breadcrumbList.map((item, idx) => {
          const isLast = idx === breadcrumbList.length - 1;

          return (
            <li key={idx} className="inline-flex items-center">
              {idx > 0 && <ChevronRightIcon />}
              {item.path && !isLast ? (
                <Link
                  href={item.path}
                  className="text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                >
                  {item.title}
                </Link>
              ) : (
                <span className={`font-bold ${isLast ? "text-blue-600 dark:text-blue-400" : "text-slate-700 dark:text-slate-200"}`}>
                  {item.title}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
