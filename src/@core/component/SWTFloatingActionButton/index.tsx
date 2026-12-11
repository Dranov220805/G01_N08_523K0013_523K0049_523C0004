"use client";
import React from "react";
import { Button } from "antd";

interface SWTFloatingActionButtonProps {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  className?: string;
}

export default function SWTFloatingActionButton({ icon, label, onClick, className = "" }: SWTFloatingActionButtonProps) {
  return (
    <div className={`fixed bottom-8 right-8 z-50 ${className}`}>
      <Button
        type="primary"
        size="large"
        className="bg-blue-600 text-white hover:bg-blue-700 border-none shadow-[0_8px_20px_rgba(37,99,235,0.3)] px-8 h-14 rounded-full font-medium text-base flex items-center gap-2"
        icon={icon}
        onClick={onClick}
      >
        {label}
      </Button>
    </div>
  );
}
