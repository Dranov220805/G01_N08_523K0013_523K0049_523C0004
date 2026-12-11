/**
 * SWTNotification — Hệ thống thông báo tùy chỉnh với màu nền theo loại.
 * Sử dụng Icon tập trung từ @/src/@core/component/icons.
 */
"use client";

import React from "react";
import { App } from "antd";
import {
  CheckCircleIcon,
  CloseCircleIcon,
  InfoCircleIcon,
  WarningCircleIcon,
} from "@/src/@core/component/icons";
import type { ArgsProps, NotificationInstance } from "antd/es/notification/interface";

let notification: NotificationInstance;

/** Khởi tạo notification instance — gọi trong component trong App wrapper */
export const useSWTNotificationInit = () => {
  const { notification: notif } = App.useApp();
  notification = notif;
};

type SWTNotificationType = "success" | "error" | "info" | "warning";

interface SWTNotificationOptions
  extends Omit<ArgsProps, "message" | "description" | "icon" | "className" | "style"> {
  placement?: ArgsProps["placement"];
  duration?: number;
}

const iconMap: Record<SWTNotificationType, React.ReactNode> = {
  success: <CheckCircleIcon className="w-6 h-6 text-white" />,
  error: <CloseCircleIcon className="w-6 h-6 text-white" />,
  info: <InfoCircleIcon className="w-6 h-6 text-white" />,
  warning: <WarningCircleIcon className="w-6 h-6 text-white" />,
};

const bgMap: Record<SWTNotificationType, string> = {
  success: "swt-notification-success",
  error: "swt-notification-error",
  info: "swt-notification-info",
  warning: "swt-notification-warning",
};

const showSWTNotification = (
  type: SWTNotificationType,
  title: string,
  description?: string | React.ReactNode,
  options?: SWTNotificationOptions,
) => {
  return notification?.open({
    ...options,
    message: (
      <span className="!text-white font-semibold text-[15px]">{title}</span>
    ),
    description: (
      <span className="!text-white/90 text-[13px]">{description}</span>
    ),
    icon: iconMap[type],
    placement: options?.placement ?? "topRight",
    duration: options?.duration ?? 4,
    className: `swt-notification ${bgMap[type]}`,
    closeIcon: (
      <span className="!text-white/80 hover:!text-white text-base">✕</span>
    ),
  });
};

export const SWTNotificationSuccess = (
  title: string,
  description?: string | React.ReactNode,
  options?: SWTNotificationOptions,
) => showSWTNotification("success", title, description, options);

export const SWTNotificationError = (
  title: string,
  description?: string | React.ReactNode,
  options?: SWTNotificationOptions,
) => showSWTNotification("error", title, description, options);

export const SWTNotificationInfo = (
  title: string,
  description?: string | React.ReactNode,
  options?: SWTNotificationOptions,
) => showSWTNotification("info", title, description, options);

export const SWTNotificationWarning = (
  title: string,
  description?: string | React.ReactNode,
  options?: SWTNotificationOptions,
) => showSWTNotification("warning", title, description, options);

export default showSWTNotification;
