/**
 * Dropdown — Popup container mở ra khi người dùng click trigger với hiệu ứng đóng/mở mượt mà.
 *
 * Hỗ trợ hiệu ứng đóng/mở mượt mà (smooth entrance & exit transition).
 * Tự động đóng khi click ra ngoài (click-outside detection).
 */
"use client";
import type React from "react";
import { useEffect, useRef, useState } from "react";

interface DropdownProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}

export const Dropdown: React.FC<DropdownProps> = ({
  isOpen,
  onClose,
  children,
  className = "",
}) => {
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [shouldRender, setShouldRender] = useState(isOpen);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
    } else {
      const timer = setTimeout(() => setShouldRender(false), 100);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        !(event.target as HTMLElement).closest(".dropdown-toggle")
      ) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!shouldRender) return null;

  return (
    <div
      ref={dropdownRef}
      className={`absolute z-50 right-0 mt-2 rounded-2xl border border-slate-200/90 dark:border-[#1f293d] bg-white dark:bg-[#111827] shadow-xl dark:shadow-[0_10px_35px_rgba(0,0,0,0.55)] transition-all duration-100 ease-out origin-top-right transform ${
        isOpen
          ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
          : "opacity-0 scale-95 -translate-y-2 pointer-events-none"
      } ${className}`}
    >
      {children}
    </div>
  );
};
