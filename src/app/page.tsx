"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/src/client/api";
import SWTGlassLoading from "@/src/@core/component/SWTGlassLoading";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      router.replace(user ? "/dashboard" : "/signin");
    }
  }, [loading, user, router]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-canvas">
      <SWTGlassLoading tip="Checking session state..." />
    </div>
  );
}
