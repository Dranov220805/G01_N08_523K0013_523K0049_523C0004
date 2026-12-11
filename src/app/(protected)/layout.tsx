"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LockOutlined } from "@ant-design/icons";
import { useSidebar } from "@/src/@core/provider/sidebar-provider";
import SWTGlassLoading from "@/src/@core/component/SWTGlassLoading";
import SWTButton from "@/src/@core/component/AntD/SWTButton";
import AppSidebar from "@/src/layouts/AppSideBar";
import AppHeader from "@/src/layouts/AppHeader";
import { useAuth } from "@/src/client/api";
import { canAccessRoute } from "@/src/client/routes";

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/signin");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex items-center justify-center h-screen bg-canvas">
        <SWTGlassLoading tip="Verifying server session..." subTip="Default-deny guard active" />
      </div>
    );
  }

  const authorized = canAccessRoute(user.roles, pathname || "/dashboard");

  const mainContentMargin = isMobileOpen
    ? "ml-0"
    : isExpanded || isHovered
      ? "lg:ml-[280px]"
      : "lg:ml-[88px]";

  return (
    <div className="flex h-screen bg-canvas overflow-hidden">
      <AppSidebar />
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ease-in-out h-screen overflow-y-auto ${mainContentMargin}`}
      >
        <AppHeader />
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-6">
          {!authorized ? (
            <div className="flex flex-col items-center justify-center min-h-[75vh] text-center p-8">
              <div className="w-20 h-20 bg-white text-ink-heading rounded-2xl flex items-center justify-center text-3xl shadow-md border border-border-subtle mb-5">
                <LockOutlined />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-rose-600 bg-rose-50 border border-rose-200 px-3 py-1 rounded-full mb-3">
                Default-Deny Policy Enforced
              </span>
              <h1 className="text-3xl font-extrabold text-ink-heading mb-2">
                403 — Access Denied
              </h1>
              <p className="text-ink max-w-md mb-6 text-sm leading-relaxed">
                Your current role set ({user.roles.join(", ") || "None"}) is not authorized to access{" "}
                <code className="font-mono bg-rose-50 text-rose-700 px-1.5 py-0.5 rounded">
                  {pathname}
                </code>
                . Note: all API endpoints independently enforce server-side RBAC and record-level authorization.
              </p>
              <SWTButton variant="primary" onClick={() => router.push("/dashboard")}>
                Return to Security Dashboard
              </SWTButton>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
