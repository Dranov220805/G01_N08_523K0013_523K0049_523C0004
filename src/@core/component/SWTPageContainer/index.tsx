"use client";
import React from "react";

interface SWTPageContainerProps {
  children: React.ReactNode;
  className?: string;
}

export default function SWTPageContainer({ children, className = "" }: SWTPageContainerProps) {
  return (
    <div className={`relative flex flex-col w-full py-2 mb-8 gap-4 ${className}`}>
      {children}
    </div>
  );
}
