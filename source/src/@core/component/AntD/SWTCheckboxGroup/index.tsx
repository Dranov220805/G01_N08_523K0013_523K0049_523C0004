/**
 * SWTCheckboxGroup — Nhóm Checkbox với layout grid tùy chỉnh.
 */
"use client";
import { Checkbox } from "antd";
import type { CheckboxGroupProps } from "antd/es/checkbox";

export type SWTCheckboxGroupProps = Omit<CheckboxGroupProps, "options"> & {
  title?: string;
  className?: string;
  options: { label: string; value: string }[];
  columns?: number;
};

const SWTCheckboxGroup = ({
  title,
  className = "",
  options,
  columns = 1,
  style,
  ...props
}: SWTCheckboxGroupProps) => {
  return (
    <div className={className}>
      {title && <h3 className="mb-2 text-sm font-medium">{title}</h3>}
      <Checkbox.Group
        {...props}
        options={options}
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${columns}, 1fr)`,
          gap: "10px",
          ...style,
        }}
      />
    </div>
  );
};

export default SWTCheckboxGroup;
