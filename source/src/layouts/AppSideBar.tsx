"use client";

import React, { Fragment, useCallback, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSidebar } from "@/src/@core/provider/sidebar-provider";
import SWTGlassLoading from "@/src/@core/component/SWTGlassLoading";
import { LogoutIcon } from "@/src/@core/component/icons";
import { useAuth } from "@/src/client/api";
import { URS_NAV_CATEGORIES } from "@/src/client/routes";

export default function AppSidebar() {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered } = useSidebar();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const roles = user?.roles ?? [];

  const visibleCategories = URS_NAV_CATEGORIES.map((cat) => ({
    ...cat,
    navItems: cat.navItems.filter(
      (item) =>
        !item.allowedRoles ||
        item.allowedRoles.some((allowed) => roles.includes(allowed))
    ),
  })).filter((cat) => cat.navItems.length > 0);

  const isActive = useCallback(
    (path: string) => {
      const normPath = path.replace(/\/$/, "");
      const normCurrent = (pathname || "").replace(/\/$/, "");
      return normCurrent === normPath || normCurrent.startsWith(`${normPath}/`);
    },
    [pathname]
  );

  const isFullSize = isExpanded || isHovered || isMobileOpen;

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
  };

  return (
    <>
      {isLoggingOut && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center min-h-screen bg-white/90 backdrop-blur-md">
          <SWTGlassLoading tip="Invalidating server session..." />
        </div>
      )}
      <aside
        className={`fixed mt-16 flex flex-col lg:mt-0 top-0 px-2.5 left-0 bg-white/95 backdrop-blur-2xl text-ink h-screen transition-all duration-300 z-50 border-r border-border-subtle
          ${isFullSize ? "w-[280px] shadow-[8px_0_32px_rgba(0,0,0,0.06)]" : "w-[88px] shadow-[4px_0_24px_rgba(0,0,0,0.02)]"}
          ${isMobileOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}
        onMouseEnter={() => !isExpanded && setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div
          className={`py-5 flex items-center ${
            !isFullSize ? "lg:justify-center" : "justify-start px-2"
          }`}
        >
          <Link href="/dashboard" className="font-black text-xl tracking-tight leading-none flex flex-col">
            {isFullSize ? (
              <>
                <div>
                  <span className="text-primary">Uni</span>
                  <span className="text-ink-heading ml-0.5">Records</span>
                </div>
                <span className="text-[10px] font-mono font-bold tracking-widest text-ink-soft uppercase mt-1">
                  Secure RBAC System
                </span>
              </>
            ) : (
              <span className="tracking-wider">
                <span className="text-primary">U</span>
                <span className="text-ink-heading">R</span>
              </span>
            )}
          </Link>
        </div>

        <div className="flex flex-col overflow-y-auto no-scrollbar flex-1">
          <nav className="mb-6">
            <div className="flex flex-col gap-4">
              {visibleCategories.map((cat) => (
                <Fragment key={cat.categoryName}>
                  <div
                    className={`mb-1.5 mt-1.5 flex items-center ${
                      !isFullSize ? "lg:justify-center" : "justify-start px-2"
                    } gap-2`}
                  >
                    <div className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                    {isFullSize && (
                      <h2 className="text-[11px] font-bold uppercase tracking-widest text-ink-soft whitespace-nowrap">
                        {cat.categoryName}
                      </h2>
                    )}
                  </div>

                  <ul className="flex flex-col gap-1">
                    {cat.navItems.map((nav) => {
                      const active = isActive(nav.path);
                      return (
                        <li key={nav.path}>
                          <Link
                            href={nav.path}
                            className={`menu-item group flex items-center gap-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                              active
                                ? "bg-primary-lighter text-primary font-bold"
                                : "text-ink hover:bg-slate-100"
                            } ${!isFullSize ? "lg:justify-center px-0" : "px-3"}`}
                          >
                            <span className={active ? "text-primary" : "text-ink-soft group-hover:text-primary"}>
                              {nav.icon}
                            </span>
                            {isFullSize && (
                              <span className="whitespace-nowrap">{nav.name}</span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </Fragment>
              ))}
            </div>
          </nav>
        </div>

        <div className="mt-auto border-t border-border-subtle py-4 px-1">
          <button
            onClick={handleLogout}
            className={`w-full group flex items-center gap-3 p-3 rounded-xl text-rose-500 hover:bg-rose-50 transition-all font-semibold text-xs ${
              !isFullSize ? "justify-center" : "justify-start"
            }`}
            title="Sign out"
          >
            <LogoutIcon />
            {isFullSize && <span>Sign Out & Revoke Session</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
