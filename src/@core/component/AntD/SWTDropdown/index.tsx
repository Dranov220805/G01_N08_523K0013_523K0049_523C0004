/**
 * SWTDropdown — Core Component bọc Ant Design Dropdown.
 * Đảm bảo tuân thủ nguyên tắc không import trực tiếp từ "antd" trong ứng dụng.
 */
"use client";

import { Dropdown, type DropdownProps } from "antd";

const SWTDropdown = (props: DropdownProps) => {
  return <Dropdown {...props} />;
};

export default SWTDropdown;
