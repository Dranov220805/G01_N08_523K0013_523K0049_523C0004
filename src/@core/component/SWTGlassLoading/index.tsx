/**
 * SWTGlassLoading — Component Loading Vòng Xoay Phát Sáng cao cấp dùng chung.
 *
 * Tính năng:
 * - Vòng xoay phát sáng Neon lồng nhau chuyển động mượt mà
 * - Đã loại bỏ background/border bao ngoài, tự động căn giữa chuẩn xác trên toàn bộ trang
 * - Hỗ trợ cả hiển thị inline trong page/container hoặc fullScreen overlay
 */
"use client";

import React from "react";

export interface SWTGlassLoadingProps {
  tip?: string;
  subTip?: string;
  className?: string;
  minHeightClass?: string;
  fullScreen?: boolean;
}

const SWTGlassLoading: React.FC<SWTGlassLoadingProps> = ({
  tip = "Đang tải dữ liệu...",
  subTip,
  className = "",
  minHeightClass = "min-h-[420px]",
  fullScreen = false,
}) => {
  const content = (
    <div
      className={`flex flex-col justify-center items-center ${minHeightClass} w-full py-16 animate-in fade-in-0 duration-300 ${className}`}
    >
      <div className="relative flex items-center justify-center mb-4">
        {/* Outer Glowing Ring */}
        <div className="w-16 h-16 rounded-full border-4 border-blue-500/20 dark:border-cyan-500/20 border-t-blue-600 dark:border-t-cyan-400 animate-spin shadow-[0_0_15px_rgba(0,242,254,0.3)]" />
        {/* Inner Counter-Rotating Ring */}
        <div
          className="absolute w-10 h-10 rounded-full border-4 border-cyan-400/30 border-t-cyan-300 animate-spin flex items-center justify-center"
          style={{ animationDirection: "reverse", animationDuration: "1s" }}
        />
        {/* Center Glowing Dot */}
        <div className="absolute w-2 h-2 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_#00f2fe]" />
      </div>

      <span className="text-sm font-bold text-slate-700 dark:text-slate-200 tracking-wide animate-pulse">
        {tip}
      </span>

      {subTip && (
        <span className="text-xs font-medium text-slate-400 dark:text-slate-500 mt-1">
          {subTip}
        </span>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-md animate-in fade-in-0 duration-300">
        <div className="max-w-md w-full">{content}</div>
      </div>
    );
  }

  return content;
};

export default SWTGlassLoading;
