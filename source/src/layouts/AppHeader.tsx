"use client";

import React, { useEffect, useState } from "react";
import SWTBadge from "@/src/@core/component/SWTBadge";
import { useSidebar } from "@/src/@core/provider/sidebar-provider";
import { SidebarToggleIcon } from "@/src/@core/component/icons";
import { SafetyCertificateOutlined } from "@ant-design/icons";
import { useAuth } from "@/src/client/api";
import { ROLE_BADGE_COLOR } from "@/src/client/routes";
import UserDropdown from "./UserDropdown";

export default function AppHeader() {
  const { isExpanded, toggleSidebar, toggleMobileSidebar } = useSidebar();
  const { user } = useAuth();
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollableDiv = document.querySelector(".overflow-y-auto");
      const top = scrollableDiv?.scrollTop || window.scrollY || 0;
      setIsScrolled(top > 15);
    };
    window.addEventListener("scroll", handleScroll, { capture: true, passive: true });
    return () => window.removeEventListener("scroll", handleScroll, { capture: true });
  }, []);

  const handleSidebarToggle = () => {
    if (window.innerWidth >= 1024) toggleSidebar();
    else toggleMobileSidebar();
  };

  return (
    <header
      className={`sticky top-0 z-40 flex items-center justify-between px-4 sm:px-8 py-3 transition-all duration-200 ${
        isScrolled
          ? "bg-white/90 backdrop-blur-md border-b border-border-subtle shadow-xs"
          : "bg-transparent"
      }`}
    >
      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={handleSidebarToggle}
          className="p-2.5 rounded-2xl bg-white hover:bg-slate-100 text-ink hover:text-primary border border-border-subtle transition-all duration-200 shadow-xs"
          title={isExpanded ? "Collapse Sidebar" : "Expand Sidebar"}
        >
          <SidebarToggleIcon isExpanded={isExpanded} />
        </button>

        <div className="hidden md:flex items-center gap-2 bg-white/90 backdrop-blur-md px-3.5 py-1.5 rounded-2xl border border-border-subtle">
          <SafetyCertificateOutlined className="text-emerald-600" />
          <span className="text-xs text-ink-soft font-semibold">Enforcement:</span>
          <SWTBadge variant="light" color="success" size="sm" className="font-bold">
            Server RBAC + CSRF + HttpOnly
          </SWTBadge>
        </div>

        <div className="hidden lg:flex items-center gap-1.5">
          {user?.roles.map((role) => (
            <SWTBadge
              key={role}
              variant="light"
              color={ROLE_BADGE_COLOR[role]}
              size="sm"
              className="font-mono font-bold"
            >
              {role}
            </SWTBadge>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <UserDropdown />
      </div>
    </header>
  );
}
