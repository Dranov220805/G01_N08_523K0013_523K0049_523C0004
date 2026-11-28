/**
 * SWTFormItem — Form.Item tùy chỉnh với label đậm và dấu * đỏ khi required.
 */
"use client";

import { Form, FormItemProps } from "antd";
import SWTRenderIf from "../../SWTRenderIf";
import React from "react";
import { convert } from "@/src/@core/utils/convert";
import SWTEmptyText from "@/src/@core/component/SWTEmptyText";

export type SWTFormItemProps = FormItemProps & {
  children?: React.ReactNode;
  text?: React.ReactNode;
  isShowText?: boolean;
};

const SWTFormItem = ({
  children,
  text = "",
  isShowText = false,
  ...props
}: SWTFormItemProps) => {
  const isRequired = props.rules?.some((rule) => (rule as any)?.required);

  return (
    <Form.Item
      {...props}
      required={false}
      label={
        <span className="font-semibold">
          {props.label}
          <SWTRenderIf condition={isRequired === undefined ? false : isRequired}>
            <span className="text-red-500 ml-1">*</span>
          </SWTRenderIf>
        </span>
      }
    >
      {isShowText ? (
        <span className="mb-1 block text-sm text-gray-500 mt-2">
          <SWTEmptyText text={convert.formatValue(text)} />
        </span>
      ) : (
        children
      )}
    </Form.Item>
  );
};

export default SWTFormItem;
