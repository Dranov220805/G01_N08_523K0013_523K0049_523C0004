/**
 * SWTFloatButton — Wrapper FloatButton Ant Design.
 * Nút nổi cố định trên màn hình, thường dùng cho hành động toàn cục.
 */
"use client";
import { FloatButton, FloatButtonProps } from "antd";

export type SWTFloatButtonProps = FloatButtonProps & {
  className?: string;
  icon?: React.ReactNode;
};

export const SWTFloatButton = ({
  shape = "circle",
  icon,
  className,
  ...props
}: SWTFloatButtonProps) => {
  return (
    <FloatButton
      className={className}
      icon={icon}
      shape={shape}
      {...props}
    />
  );
};
