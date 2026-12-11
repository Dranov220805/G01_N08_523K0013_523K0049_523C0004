"use client";

/**
 * ThemeProvider — Cấu hình theme trung tâm cho Ant Design component trong Admin Web App.
 *
 * Áp dụng token màu cam #FF7900, typography Inter và loại bỏ dark mode.
 *
 * GHI CHÚ BẢO TRÌ:
 * Khi cần thay đổi màu sắc chủ đạo của Ant Design (nút bấm, dropdown, table, modal...),
 * hãy chỉnh sửa các token trong `theme.token` hoặc `theme.components` dưới đây.
 */
import React from "react";
import { App, ConfigProvider, theme as antdTheme } from "antd";
import viVN from "antd/locale/vi_VN";

interface ThemeProviderProps {
  children: React.ReactNode;
}

const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        algorithm: antdTheme.defaultAlgorithm,
        token: {
          /* [Brand Colors / Ant Design] Khớp với DESIGN.md */
          colorPrimary: "#FF7900",
          colorLink: "#FF7900",
          colorLinkHover: "#FAA85E",
          colorSuccess: "#00BC7D",
          colorError: "#FF0000",
          colorInfo: "#00C3FF",

          /* [Typography & Geometry] */
          fontFamily: "var(--font-sans), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
          fontSize: 14,
          borderRadius: 12,

          /* [Surfaces & Text] */
          colorBgContainer: "#ffffff",
          colorBgElevated: "#ffffff",
          colorBgLayout: "#F3F4F6",
          colorBorder: "#E4E4E6",
          colorBorderSecondary: "#D9D9D9",
          colorText: "#495261",
          colorTextHeading: "#0F172B",
          colorTextPlaceholder: "#98A2B3",
          colorTextDisabled: "#CACBCD",
        },
        components: {
          Button: {
            controlHeight: 40,
            borderRadius: 8,
            primaryColor: "#ffffff",
            colorPrimaryHover: "#FAA85E",
            colorPrimaryActive: "#e35d00",
          },
          Input: {
            controlHeight: 40,
            borderRadius: 8,
            activeBorderColor: "#FF7900",
            hoverBorderColor: "#FAA85E",
          },
          Select: {
            controlHeight: 40,
            borderRadius: 8,
            colorPrimaryHover: "#FAA85E",
            colorPrimary: "#FF7900",
          },
          Card: {
            borderRadiusLG: 14,
            colorBorderSecondary: "#E4E4E6",
          },
        },
      }}
    >
      <App>{children}</App>
    </ConfigProvider>
  );
};

export default ThemeProvider;

