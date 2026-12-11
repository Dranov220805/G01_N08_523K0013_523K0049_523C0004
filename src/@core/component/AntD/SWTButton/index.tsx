"use client";

/**
 * SWTButton — Wrapper Ant Design Button với thiết kế chuẩn hóa.
 *
 * Áp dụng token từ DESIGN.md:
 * - Chiều cao chuẩn: 40px cho size md (h-10), 32px cho sm, 48px cho lg
 * - Bo góc: 8px (rounded-sm / radius.sm — thang --radius-sm/md/lg = 8/14/16px định nghĩa
 *   ở globals.css; `rounded-lg` là 16px trong thang này, không phải 8px)
 * - Màu chủ đạo: Cam #FF7900 (primary), hover #FAA85E (soft), active #E35D00 (dark)
 * - Micro-interaction: Nhấn nảy nhẹ active:scale-[0.98]
 *
 * GHI CHÚ BẢO TRÌ:
 * Khi cần thay đổi style variant, khoảng cách padding hoặc hiệu ứng nút bấm,
 * hãy chỉnh sửa tại các object `variantClasses` hoặc `sizeClasses` bên dưới.
 *
 * [T2-TL-06 follow-up] Dùng `variant="inverse"` khi đặt nút TRÊN 1 NỀN MÀU/ĐẬM (header thẻ
 * màu brand, banner) — 4 variant còn lại (`primary`/`outline`/`secondary`/`ghost`) đều thiết
 * kế cho nền trang sáng và dùng Tailwind `!` (== CSS `!important`) cho `bg`/`text`/`border`,
 * nên KHÔNG override được bằng className thường từ nơi gọi (2 khai báo `!important` cùng
 * property thì thứ tự build của Tailwind quyết định thắng/thua, không phải thứ tự trong
 * class attribute — không đáng tin cậy để dựa vào). Nếu cần 1 tông "trên nền màu" khác,
 * đừng cố ép className từ ngoài — thêm 1 variant mới vào đây, cùng khuôn với `inverse`.
 */
import React from "react";
import { Button, ButtonProps } from "antd";

export type SWTButtonVariant = "primary" | "outline" | "ghost" | "secondary" | "inverse";
export type SWTButtonSize = "sm" | "md" | "lg";

export type SWTButtonProps = Omit<ButtonProps, "size" | "type" | "variant"> & {
  children?: React.ReactNode;
  size?: SWTButtonSize;
  variant?: SWTButtonVariant;
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
  block?: boolean;
};

const SWTButton: React.FC<SWTButtonProps> = ({
  children,
  size = "md",
  variant = "primary",
  startIcon,
  endIcon,
  onClick,
  className = "",
  disabled = false,
  block = false,
  ...props
}) => {
  /* Khung chiều cao và padding chuẩn */
  const sizeClasses: Record<SWTButtonSize, string> = {
    sm: "h-8 px-3 text-xs",
    md: "h-10 px-4 text-sm",
    lg: "h-12 px-6 text-base",
  };

  /* Bảng màu biến thể chuẩn DESIGN.md */
  const variantClasses: Record<SWTButtonVariant, string> = {
    primary:
      "!bg-primary hover:!bg-primary-light active:!bg-brand-dark !text-white !border-transparent shadow-xs font-semibold",
    outline:
      "!bg-white hover:!bg-primary-lighter !text-ink hover:!text-primary !border-border-subtle hover:!border-primary-light font-medium",
    secondary:
      "!bg-primary-lighter hover:!bg-brand-soft-hover !text-primary !border-transparent font-semibold",
    ghost:
      "!bg-transparent hover:!bg-canvas !text-ink hover:!text-primary !border-transparent font-medium",
    // [T2-TL-06 follow-up] Nền bán trong suốt trắng nhạt + viền trắng mờ + chữ trắng — đọc rõ
    // trên header/banner màu đậm mà không chọi tông như nút primary/outline vốn thiết kế cho
    // nền sáng. Đổi tông (đậm/nhạt hơn /10, /20, /30) thì sửa đúng 3 giá trị opacity dưới đây.
    inverse:
      "!bg-white/10 hover:!bg-white/20 !text-white !border-white/30 hover:!border-white/50 font-medium backdrop-blur-sm",
  };

  return (
    <Button
      className={`
        inline-flex items-center justify-center gap-2 rounded-sm transition-all duration-150
        active:scale-[0.98]
        ${block ? "w-full" : ""}
        ${sizeClasses[size]}
        ${variantClasses[variant]}
        ${disabled ? "!cursor-not-allowed !opacity-50 !shadow-none" : ""}
        ${className}
      `.trim()}
      onClick={onClick}
      disabled={disabled}
      {...props}
    >
      {startIcon && <span className="inline-flex items-center shrink-0">{startIcon}</span>}
      {children}
      {endIcon && <span className="inline-flex items-center shrink-0">{endIcon}</span>}
    </Button>
  );
};

export default SWTButton;

