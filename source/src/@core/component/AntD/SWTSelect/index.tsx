/**
 * SWTSelect — Wrapper Ant Design Select với placeholder tự động và loading state.
 */
"use client";
import { Select, SelectProps, Tag } from "antd";
import clsx from "clsx";
import SWTSpin from "../SWTSpin";

type OptionType = {
  label: string;
  value: string | number;
  disabled?: boolean;
};

type TagRender = SelectProps["tagRender"];
const tagRender: TagRender = (props) => {
  const { label, closable, onClose } = props;
  const onPreventMouseDown = (event: React.MouseEvent<HTMLSpanElement>) => {
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <Tag onMouseDown={onPreventMouseDown} closable={closable} onClose={onClose}>
      {label}
    </Tag>
  );
};

export type SWTSelectProps = SelectProps & {
  label?: string;
  onChange?: SelectProps["onChange"];
  options?: OptionType[];
  showSearch?: boolean;
  disabled?: boolean;
  className?: string;
  allowClear?: boolean;
  loading?: boolean;
  popupClassName?: string;
};

const SWTSelect = ({ loading = false, popupClassName, classNames, ...props }: SWTSelectProps) => {
  const popupClass = clsx("custom-mentor-select-popup", popupClassName);

  const mergedClassNames = {
    ...classNames,
    popup: {
      root: popupClass,
    },
  };

  const selectNode = (
    <Select
      {...props}
      className={clsx("w-full custom-mentor-select", props?.className)}
      classNames={mergedClassNames}
      placeholder={
        props.placeholder
          ? props.placeholder
          : props.label
            ? `Chọn ${props.label.toLowerCase()}`
            : "Chọn dữ liệu"
      }
      showSearch={props?.showSearch ?? false}
      allowClear={props?.allowClear ?? true}
      variant={props?.variant ?? "outlined"}
      disabled={props?.disabled ?? false}
      size={props?.size ?? "middle"}
      maxTagCount="responsive"
      tagRender={tagRender}
      virtual={props?.virtual ?? true}
    />
  );

  if (loading) {
    return <SWTSpin spinning={true}>{selectNode}</SWTSpin>;
  }

  return selectNode;
};

SWTSelect.Option = Select.Option;

export default SWTSelect;
