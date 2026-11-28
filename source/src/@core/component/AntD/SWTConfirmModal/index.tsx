/**
 * SWTConfirmModal — Core Confirm Modal dùng chung cho toàn bộ ứng dụng.
 * Hỗ trợ xác nhận xóa, cảnh báo nguy hiểm, hoặc xác nhận thao tác quan trọng.
 */
"use client";

import React from "react";
import SWTModal from "../SWTModal";
import SWTButton from "../SWTButton";

export interface SWTConfirmModalProps {
  open: boolean;
  title?: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const SWTConfirmModal: React.FC<SWTConfirmModalProps> = ({
  open,
  title = "Xác nhận xóa?",
  description = "Thao tác này sẽ không thể hoàn tác.",
  confirmText = "Xác Nhận Xóa",
  cancelText = "Hủy Bỏ",
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  return (
    <SWTModal
      open={open}
      onCancel={onCancel}
      footer={null}
      width={440}
      centered
      loading={loading}
      title={title}
    >
      <div className="flex flex-col gap-4 pt-1">
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium mb-0">
          {description}
        </p>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <SWTButton variant="outline" onClick={onCancel} disabled={loading}>
            {cancelText}
          </SWTButton>
          <SWTButton
            color={danger ? "danger" : "primary"}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmText}
          </SWTButton>
        </div>
      </div>
    </SWTModal>
  );
};

export default SWTConfirmModal;
