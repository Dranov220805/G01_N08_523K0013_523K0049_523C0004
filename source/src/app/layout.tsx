"use client";

import React from "react";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import ThemeProvider from "@/src/@core/provider/theme-provider";
import { SidebarProvider } from "@/src/@core/provider/sidebar-provider";
import { useMessageInit } from "@/src/@core/utils/message";
import { AuthProvider } from "@/src/client/api";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700", "800"],
  variable: "--font-heading",
  display: "swap",
});

const MessageInitializer = ({ children }: { children: React.ReactNode }) => {
  useMessageInit();
  return <>{children}</>;
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakartaSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <title>University Records System — Secure Access Control</title>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <link rel="icon" type="image/png" href="/images/main/app-logo.png" />
      </head>
      <body className={`${inter.className} font-sans antialiased text-ink bg-canvas`}>
        <ThemeProvider>
          <MessageInitializer>
            <AuthProvider>
              <SidebarProvider>{children}</SidebarProvider>
            </AuthProvider>
          </MessageInitializer>
        </ThemeProvider>
      </body>
    </html>
  );
}
