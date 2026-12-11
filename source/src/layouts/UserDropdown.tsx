"use client";

import React, { useState } from "react";
import SWTAvatar from "@/src/@core/component/AntD/SWTAvatar";
import { Dropdown } from "@/src/@core/component/SWTDropdown/Dropdown";
import { DropdownItem } from "@/src/@core/component/SWTDropdown/DropdownItem";
import { LogoutIcon, UserIcon } from "@/src/@core/component/icons";
import { useAuth } from "@/src/client/api";
import { useRouter } from "next/navigation";

export default function UserDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const { user, logout } = useAuth();
  const router = useRouter();

  const userName = user?.fullName || "Authenticated User";
  const userRole = user?.roles?.join(" · ") || "NO ROLE";
  const userInitials = userName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("") || "UR";

  return (
    <div className="relative">
      <div
        onClick={() => setIsOpen((p) => !p)}
        className="dropdown-toggle flex items-center gap-3 p-1.5 pr-3.5 rounded-2xl bg-white hover:bg-primary-lighter border border-border-subtle hover:border-primary-light cursor-pointer transition-all duration-200 shadow-xs"
      >
        <SWTAvatar
          className="bg-primary text-white font-extrabold text-xs border-2 border-primary-light shrink-0"
          size={36}
        >
          {userInitials}
        </SWTAvatar>
        <div className="hidden sm:flex flex-col text-left">
          <span className="text-xs font-extrabold text-ink-heading leading-tight">
            {userName}
          </span>
          <span className="text-[10px] font-mono font-bold text-primary leading-tight tracking-wider uppercase mt-0.5">
            {userRole}
          </span>
        </div>
      </div>

      <Dropdown
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        className="w-64 p-1.5 top-full mt-2.5 right-0 bg-white border border-border-subtle rounded-md shadow-xl"
      >
        <div className="px-3 py-2.5 border-b border-border-subtle bg-surface-muted rounded-xl mb-1">
          <p className="text-sm font-extrabold text-ink-heading mb-0 leading-snug">
            {userName}
          </p>
          <p className="text-xs font-mono text-ink-soft mt-0.5">@{user?.username}</p>
          <span className="text-[10px] font-mono font-bold text-primary tracking-wider uppercase mt-1 inline-block">
            {userRole}
          </span>
        </div>

        <div className="flex flex-col gap-0.5">
          <DropdownItem
            onItemClick={() => {
              setIsOpen(false);
              router.push("/dashboard");
            }}
            baseClassName="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-ink hover:bg-primary-lighter hover:text-primary transition-colors"
          >
            <UserIcon className="w-4 h-4 text-ink-soft shrink-0" />
            <span>Session & Security Profile</span>
          </DropdownItem>

          <div className="w-full h-px bg-border-subtle my-0.5" />

          <DropdownItem
            onItemClick={() => {
              setIsOpen(false);
              logout();
            }}
            baseClassName="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-500 hover:bg-rose-50 transition-colors"
          >
            <LogoutIcon className="w-4 h-4 text-rose-500 shrink-0" />
            <span>Sign Out (Invalidate Session)</span>
          </DropdownItem>
        </div>
      </Dropdown>
    </div>
  );
}
