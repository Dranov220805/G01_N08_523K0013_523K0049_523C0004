"use client";

/**
 * SWTCard — Wrapper Ant Design Card với phong cách chuẩn hóa.
 *
 * Áp dụng token từ DESIGN.md:
 * - Nền: Trắng / Surface Card (#ffffff / #F7FAFC)
 * - Viền: 1px Subtle Border (#E4E4E6)
 * - Bo góc: 14px (rounded-md / radius.md)
 * - Đổ bóng nhẹ: shadow-xs
 * - Tích hợp khung xương SWTSkeleton khi đang tải dữ liệu.
 *
 * GHI CHÚ BẢO TRÌ:
 * Khi cần thay đổi kiểu dáng Card (bo góc, border, padding mặc định),
 * hãy chỉnh sửa tại `CARD_BASE_CLASS` bên dưới.
 */
import React from "react";
import { Card, CardProps } from "antd";
import { SWTSkeleton } from "../SWTSkeleton";

export type SWTCardProps = CardProps & {
  children?: React.ReactNode;
  loading?: boolean;
  height?: string | number | "table";
};

const CARD_BASE_CLASS =
  "!rounded-md !border !border-border-subtle !bg-white shadow-xs overflow-hidden";

const SWTCard: React.FC<SWTCardProps> = ({
  children,
  loading = false,
  height,
  className = "",
  ...props
}) => {
  if (loading) {
    return (
      <SWTSkeleton.Node loading={loading} className="w-full mt-3 rounded-md" height={height} />
    );
  }

  return (
    <Card
      {...props}
      variant="borderless"
      className={`${CARD_BASE_CLASS} ${className}`.trim()}
    >
      {children}
    </Card>
  );
};

export default SWTCard;

