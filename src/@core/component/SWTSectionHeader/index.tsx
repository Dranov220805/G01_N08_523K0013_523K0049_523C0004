"use client";
import React from "react";
import { Typography } from "antd";

const { Title, Text } = Typography;

interface SWTSectionHeaderProps {
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
}

export default function SWTSectionHeader({ title, description, children, className = "" }: SWTSectionHeaderProps) {
  return (
    <div className={`flex justify-between items-center pb-6 border-b border-slate-200/80 dark:border-[#1f293d] ${className}`}>
      <div>
        <Title level={3} className="!mb-1 !font-bold !text-slate-800 dark:!text-white">
          {title}
        </Title>
        {description && (
          <Text className="!text-slate-500 dark:!text-slate-400 text-sm">{description}</Text>
        )}
      </div>
      {children && (
        <div className="flex items-center gap-4">
          {children}
        </div>
      )}
    </div>
  );
}
