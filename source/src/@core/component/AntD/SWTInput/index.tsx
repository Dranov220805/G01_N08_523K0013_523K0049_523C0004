"use client";

/**
 * SWTInput — Bộ wrapper các loại Input của Ant Design.
 *
 * Áp dụng chuẩn thiết kế từ DESIGN.md:
 * - Chiều cao chuẩn: 40px (min-h-[40px])
 * - Bo góc: 8px (rounded-sm — theo thang --radius-sm/md/lg = 8/14/16px định nghĩa ở
 *   globals.css; `rounded-lg` KHÔNG phải 8px trong thang này, nó là 16px, xem finding
 *   audit 2026-08-27)
 * - Màu viền: #E4E4E6 (border-subtle), Focus: #FF7900 (primary)
 * - Màu chữ: #495261 (ink), Placeholder: #98A2B3 (ink-soft)
 *
 * GHI CHÚ BẢO TRÌ:
 * Khi cần thay đổi kiểu dáng cơ bản của tất cả các ô nhập liệu trong hệ thống,
 * hãy chỉnh sửa tại `INPUT_BASE_CLASS` bên dưới.
 */
import React from "react";
import { Input, GetProps } from "antd";
import PasswordCursor from "@/src/@core/component/SWTIcon/iconoir/password-cursor";
import SearchIcon from "@/src/@core/component/SWTIcon/iconoir/search";

type InputProps = GetProps<typeof Input>;
type PasswordProps = GetProps<typeof Input.Password>;
type TextAreaProps = GetProps<typeof Input.TextArea>;
type SearchProps = GetProps<typeof Input.Search>;
type OTPProps = GetProps<typeof Input.OTP>;

const { Search, TextArea, OTP, Password } = Input;

export type SWTInputProps = InputProps & { label?: string; className?: string };
export type SWTInputPasswordProps = PasswordProps & { className?: string };
export type SWTInputTextAreaProps = TextAreaProps & { className?: string };
export type SWTInputSearchProps = Omit<SearchProps, "onChange"> & {
  className?: string;
  onChange?: (value: string) => void;
};
export type SWTInputOTPProps = OTPProps & { className?: string };

/**
 * Class CSS cơ sở cho mọi input: Chiều cao 40px, viền subtle, focus ring brand cam #FF7900.
 */
const INPUT_BASE_CLASS =
  "w-full rounded-sm border border-border-subtle bg-white px-3 py-2 min-h-[40px] text-sm text-ink placeholder-ink-soft transition-all duration-150 focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:opacity-50";

/**
 * SWTInput — Ô nhập text tiêu chuẩn
 * @param props - Thuộc tính mở rộng từ Ant Design Input
 */
const SWTInput = ({ ...props }: SWTInputProps) => {
  return (
    <Input
      {...props}
      placeholder={
        props.placeholder
          ? props.placeholder
          : props?.label !== undefined && props?.label !== null
            ? "Nhập " + props.label.toLowerCase()
            : "Nhập dữ liệu"
      }
      onChange={(e: any) => props?.onChange?.(e.target.value)}
      showCount={props?.showCount ?? false}
      maxLength={props?.maxLength ?? 250}
      allowClear={props?.allowClear ?? true}
      className={`${INPUT_BASE_CLASS} ${props.className ?? ""}`}
    />
  );
};

/**
 * SWTInputPassword — Ô nhập mật khẩu với nút ẩn/hiện và icon bảo mật
 */
const SWTInputPassword = ({ ...props }: SWTInputPasswordProps) => {
  return (
    <Password
      {...props}
      onChange={(e: any) => props?.onChange?.(e.target.value)}
      prefix={<PasswordCursor />}
      maxLength={props.maxLength ?? 32}
      allowClear={props.allowClear ?? true}
      placeholder={props.placeholder ?? "Nhập mật khẩu"}
      className={`${INPUT_BASE_CLASS} ${props.className ?? ""}`}
    />
  );
};

/**
 * SWTInputTextArea — Ô nhập văn bản nhiều dòng
 */
const SWTInputTextArea = ({ ...props }: SWTInputTextAreaProps) => {
  return (
    <TextArea
      {...props}
      onChange={(e: any) => props?.onChange?.(e.target.value)}
      maxLength={props.maxLength}
      showCount={props.showCount ?? false}
      className={`${INPUT_BASE_CLASS} ${props.className ?? ""}`}
    />
  );
};

/**
 * SWTInputSearch — Ô tìm kiếm nhanh với icon tìm kiếm
 */
const SWTInputSearch = ({ className, ...props }: SWTInputSearchProps) => {
  return (
    <Input.Search
      prefix={<SearchIcon size={20} className="text-ink-soft" />}
      variant="borderless"
      placeholder={props.placeholder ?? "Tìm kiếm"}
      {...props}
      className={`
        !border !border-border-subtle
        hover:!border-primary-light
        focus-within:!border-primary
        focus-within:!ring-2 focus-within:!ring-primary/20
        !rounded-sm !bg-white
        transition-all duration-200
        px-2 min-h-[40px]
        ${className ?? ""}
      `.trim()}
      onChange={(e: any) => props?.onChange?.(e.target.value)}
    />
  );
};

/**
 * SWTInputOTP — Ô nhập mã OTP / xác thực nhiều ký tự
 */
const SWTInputOTP = ({ ...props }: SWTInputOTPProps) => {
  return (
    <OTP
      {...props}
      onChange={(e: any) => props?.onChange?.(e.target.value)}
      length={props.length ?? 6}
      className={`${INPUT_BASE_CLASS} ${props.className ?? ""}`}
    />
  );
};

SWTInput.Password = SWTInputPassword;
SWTInput.Search = SWTInputSearch;
SWTInput.TextArea = SWTInputTextArea;
SWTInput.OTP = SWTInputOTP;

export { SWTInput, SWTInputPassword, SWTInputTextArea, SWTInputSearch, SWTInputOTP };
export default SWTInput;

