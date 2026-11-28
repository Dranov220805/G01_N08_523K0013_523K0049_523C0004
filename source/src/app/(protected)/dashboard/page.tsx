"use client";

import React, { useState } from "react";
import Link from "next/link";
import SWTPageContainer from "@/src/@core/component/SWTPageContainer";
import SWTSectionHeader from "@/src/@core/component/SWTSectionHeader";
import SWTCard from "@/src/@core/component/AntD/SWTCard";
import SWTButton from "@/src/@core/component/AntD/SWTButton";
import SWTBadge from "@/src/@core/component/SWTBadge";
import { ursApi, useAuth } from "@/src/client/api";
import { ROLE_BADGE_COLOR, URS_NAV_CATEGORIES } from "@/src/client/routes";

interface ProbeResult {
  label: string;
  endpoint: string;
  httpStatus: number;
  outcome: "ALLOWED" | "BLOCKED";
  message: string;
  timestamp: string;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [probeLog, setProbeLog] = useState<ProbeResult[]>([]);
  const [runningProbe, setRunningProbe] = useState<string | null>(null);

  if (!user) return null;

  const runProbe = async (
    label: string,
    endpoint: string,
    fn: () => Promise<any>
  ) => {
    setRunningProbe(label);
    try {
      const res = await fn();
      setProbeLog((prev) => [
        {
          label,
          endpoint,
          httpStatus: 200,
          outcome: "ALLOWED",
          message: `Authorized (200 OK) — returned ${
            Array.isArray(res?.data) ? `${res.data.length} record(s)` : "payload"
          }`,
          timestamp: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
    } catch (err: any) {
      setProbeLog((prev) => [
        {
          label,
          endpoint,
          httpStatus: err?.status || 403,
          outcome: "BLOCKED",
          message: err?.message || "Rejected by server policy",
          timestamp: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
    } finally {
      setRunningProbe(null);
    }
  };

  const accessibleModules = URS_NAV_CATEGORIES.flatMap((c) => c.navItems).filter(
    (item) =>
      item.path !== "/dashboard" &&
      (!item.allowedRoles || item.allowedRoles.some((r) => user.roles.includes(r)))
  );

  return (
    <SWTPageContainer>
      <SWTSectionHeader
        title={`Welcome, ${user.fullName}`}
        description="University Records System — Server-Side Default-Deny RBAC & Record-Level Access Control"
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SWTCard>
          <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">
            Authenticated Identity
          </p>
          <p className="text-xl font-extrabold text-ink-heading mt-1">@{user.username}</p>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {user.roles.map((r) => (
              <SWTBadge key={r} variant="light" color={ROLE_BADGE_COLOR[r]} size="sm">
                {r}
              </SWTBadge>
            ))}
          </div>
        </SWTCard>

        <SWTCard>
          <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">
            Session & Transport Controls
          </p>
          <p className="text-xl font-extrabold text-emerald-600 mt-1">
            HttpOnly + Synchronizer CSRF
          </p>
          <p className="text-xs text-ink mt-2">
            Opaque 256-bit token hashed with SHA-256 in PostgreSQL; destroyed immediately on logout.
          </p>
        </SWTCard>

        <SWTCard>
          <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">
            Database Layer Isolation
          </p>
          <p className="text-xl font-extrabold text-ink-heading mt-1">
            Role: <span className="font-mono text-primary">urs_app</span>
          </p>
          <p className="text-xs text-ink mt-2">
            100% parameterized SQL ($1..$n); append-only audit_logs protected by REVOKE + trigger.
          </p>
        </SWTCard>
      </div>

      <SWTCard className="mt-2">
        <h3 className="text-base font-extrabold text-ink-heading mb-3">
          Authorized Portals for Your Active Role(s)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {accessibleModules.map((mod) => (
            <Link
              key={mod.path}
              href={mod.path}
              className="flex flex-col justify-between p-4 rounded-xl border border-border-subtle hover:border-primary bg-surface-muted hover:bg-primary-lighter/40 transition-all"
            >
              <div>
                <div className="flex items-center gap-2 text-primary font-bold text-sm">
                  {mod.icon}
                  <span>{mod.name}</span>
                </div>
                <p className="text-xs text-ink mt-1.5">{mod.description}</p>
              </div>
              <span className="text-xs font-mono font-bold text-primary mt-3">
                Open {mod.path} →
              </span>
            </Link>
          ))}
        </div>
      </SWTCard>

      <SWTCard className="mt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-extrabold text-ink-heading">
              Live Server-Side Security Policy Verifier
            </h3>
            <p className="text-xs text-ink mt-0.5">
              Hiding UI buttons is not authorization. Trigger direct API calls below from your current session (@{user.username}) to verify server-side enforcement and audit logging.
            </p>
          </div>
          {probeLog.length > 0 && (
            <SWTButton variant="outline" size="sm" onClick={() => setProbeLog([])}>
              Clear Log
            </SWTButton>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5">
          <SWTButton
            variant="outline"
            size="sm"
            loading={runningProbe === "IDOR"}
            onClick={() =>
              runProbe("IDOR: Read Student #2 Grades", "GET /api/students/2/grades", () =>
                ursApi.get("/api/students/2/grades")
              )
            }
          >
            Probe T07/T17: GET /api/students/2/grades
          </SWTButton>

          <SWTButton
            variant="outline"
            size="sm"
            loading={runningProbe === "GRADE_TAMPER"}
            onClick={() =>
              runProbe("Direct Grade Tamper (CS202)", "POST /api/courses/2/grades", () =>
                ursApi.post("/api/courses/2/grades", {
                  enrollmentId: 3,
                  midtermScore: 10,
                  finalScore: 10,
                })
              )
            }
          >
            Probe T08/T11/T13: POST /api/courses/2/grades
          </SWTButton>

          <SWTButton
            variant="outline"
            size="sm"
            loading={runningProbe === "AUDIT_READ"}
            onClick={() =>
              runProbe("Read Security Audit Logs", "GET /api/audit/logs", () =>
                ursApi.get("/api/audit/logs?limit=10")
              )
            }
          >
            Probe T14: GET /api/audit/logs
          </SWTButton>

          <SWTButton
            variant="outline"
            size="sm"
            loading={runningProbe === "ADMIN_ROLE"}
            onClick={() =>
              runProbe("Privilege Escalation: Assign ADMIN", "POST /api/admin/users/1/roles", () =>
                ursApi.post("/api/admin/users/1/roles", { role: "SYSTEM_ADMIN" })
              )
            }
          >
            Probe T16: POST /api/admin/users/1/roles
          </SWTButton>

          <SWTButton
            variant="outline"
            size="sm"
            loading={runningProbe === "SQLI"}
            onClick={() =>
              runProbe(
                "SQL Injection Search Payload",
                "GET /api/students?q=' UNION SELECT password_hash FROM users--",
                () =>
                  ursApi.get(
                    `/api/students?q=${encodeURIComponent(
                      "' UNION SELECT password_hash FROM users--"
                    )}`
                  )
              )
            }
          >
            Probe T18: SQLi Payload on /api/students
          </SWTButton>
        </div>

        {probeLog.length > 0 && (
          <div className="mt-4 border border-border-subtle rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-muted border-b border-border-subtle text-ink-soft uppercase">
                <tr>
                  <th className="px-3 py-2">Time</th>
                  <th className="px-3 py-2">Probe</th>
                  <th className="px-3 py-2">Endpoint</th>
                  <th className="px-3 py-2">Decision</th>
                  <th className="px-3 py-2">Server Response</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {probeLog.map((item, idx) => (
                  <tr key={idx} className="bg-white">
                    <td className="px-3 py-2 font-mono text-ink-soft">{item.timestamp}</td>
                    <td className="px-3 py-2 font-semibold text-ink-heading">{item.label}</td>
                    <td className="px-3 py-2 font-mono">{item.endpoint}</td>
                    <td className="px-3 py-2">
                      <SWTBadge
                        variant="light"
                        color={item.outcome === "ALLOWED" ? "success" : "error"}
                        size="sm"
                      >
                        {item.httpStatus} {item.outcome}
                      </SWTBadge>
                    </td>
                    <td className="px-3 py-2 text-ink">{item.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SWTCard>
    </SWTPageContainer>
  );
}
