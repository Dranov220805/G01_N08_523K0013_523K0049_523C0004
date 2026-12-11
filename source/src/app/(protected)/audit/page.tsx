"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Tabs } from "antd";
import SWTPageContainer from "@/src/@core/component/SWTPageContainer";
import SWTSectionHeader from "@/src/@core/component/SWTSectionHeader";
import SWTCard from "@/src/@core/component/AntD/SWTCard";
import SWTButton from "@/src/@core/component/AntD/SWTButton";
import SWTTable from "@/src/@core/component/AntD/SWTTable";
import SWTSelect from "@/src/@core/component/AntD/SWTSelect";
import SWTBadge from "@/src/@core/component/SWTBadge";
import { showNotificationError } from "@/src/@core/utils/message";
import { ursApi } from "@/src/client/api";

const EVENT_TYPES = [
  "",
  "LOGIN_SUCCESS",
  "LOGIN_FAILED",
  "LOGOUT",
  "USER_CREATED",
  "USER_DISABLED",
  "USER_ENABLED",
  "ROLE_ASSIGNED",
  "ROLE_REMOVED",
  "GRADE_UPSERT_SUCCESS",
  "GRADE_MODIFY_REJECTED",
  "RECORD_ACCESS_REJECTED",
  "ENROLLMENT_CREATED",
];

export default function SecurityAuditorPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [rbacConfig, setRbacConfig] = useState<any | null>(null);
  const [eventFilter, setEventFilter] = useState("");
  const [resultFilter, setResultFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const loadAuditData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (eventFilter) qs.set("eventType", eventFilter);
      if (resultFilter) qs.set("result", resultFilter);
      qs.set("limit", "200");

      const [logRes, cfgRes] = await Promise.all([
        ursApi.get<{ data: any[] }>(`/api/audit/logs?${qs.toString()}`),
        ursApi.get<{ data: any }>("/api/audit/rbac-config"),
      ]);
      setLogs(logRes.data);
      setRbacConfig(cfgRes.data);
    } catch (err: any) {
      showNotificationError(err?.message || "Failed to load audit data.");
    } finally {
      setLoading(false);
    }
  }, [eventFilter, resultFilter]);

  useEffect(() => {
    loadAuditData();
  }, [loadAuditData]);

  return (
    <SWTPageContainer>
      <SWTSectionHeader
        title="Security Audit Logs & Access-Control Inspection"
        description="Read-only Security Auditor console. Audit records are append-only (UPDATE, DELETE, and TRUNCATE are revoked and trigger-blocked in PostgreSQL)."
      >
        <SWTButton variant="outline" onClick={loadAuditData}>
          Refresh Logs
        </SWTButton>
      </SWTSectionHeader>

      <SWTCard loading={loading}>
        <Tabs
          items={[
            {
              key: "logs",
              label: `Append-Only Security Audit Logs (${logs.length})`,
              children: (
                <div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                    <SWTSelect
                      value={eventFilter}
                      allowClear={false}
                      onChange={(v) => setEventFilter(String(v ?? ""))}
                      options={EVENT_TYPES.map((e) => ({
                        value: e,
                        label: e ? `Event: ${e}` : "All Event Types",
                      }))}
                    />
                    <SWTSelect
                      value={resultFilter}
                      allowClear={false}
                      onChange={(v) => setResultFilter(String(v ?? ""))}
                      options={[
                        { value: "", label: "All Results" },
                        { value: "SUCCESS", label: "Result: SUCCESS" },
                        { value: "DENIED", label: "Result: DENIED" },
                        { value: "FAILURE", label: "Result: FAILURE" },
                      ]}
                    />
                  </div>

                  <SWTTable
                    rowKey="id"
                    dataSource={logs}
                    columns={[
                      {
                        title: "ID",
                        dataIndex: "id",
                        width: 70,
                        render: (v: string) => <span className="font-mono text-xs">#{v}</span>,
                      },
                      {
                        title: "Timestamp (UTC)",
                        dataIndex: "created_at",
                        render: (v: string) => (
                          <span className="font-mono text-xs">
                            {new Date(v).toISOString().replace("T", " ").slice(0, 19)}
                          </span>
                        ),
                      },
                      {
                        title: "Acting User",
                        render: (_: any, r: any) => (
                          <span className="font-mono font-semibold">
                            @{r.actor_username}
                            {r.actor_user_id ? ` (#${r.actor_user_id})` : ""}
                          </span>
                        ),
                      },
                      {
                        title: "Event Type",
                        dataIndex: "event_type",
                        render: (v: string) => (
                          <span className="font-mono text-xs font-bold text-ink-heading">{v}</span>
                        ),
                      },
                      {
                        title: "Target Resource",
                        dataIndex: "target_resource",
                        render: (v: string) => <span className="font-mono text-xs">{v}</span>,
                      },
                      {
                        title: "Result",
                        dataIndex: "result",
                        render: (v: string) => (
                          <SWTBadge
                            variant="light"
                            color={v === "SUCCESS" ? "success" : v === "DENIED" ? "error" : "warning"}
                            size="sm"
                          >
                            {v}
                          </SWTBadge>
                        ),
                      },
                      {
                        title: "Non-Sensitive Details",
                        dataIndex: "details",
                        render: (v: any) => (
                          <code className="text-[11px] font-mono text-ink bg-surface-muted px-2 py-0.5 rounded block max-w-xs truncate">
                            {JSON.stringify(v)}
                          </code>
                        ),
                      },
                    ]}
                  />
                </div>
              ),
            },
            {
              key: "acm",
              label: "Access-Control Matrix & Role Assignments",
              children: rbacConfig ? (
                <div className="flex flex-col gap-6">
                  <div>
                    <h4 className="text-sm font-extrabold text-ink-heading mb-2">
                      Active Policy Matrix (Default-Deny)
                    </h4>
                    <SWTTable
                      rowKey={(r: any) => `${r.resource}-${r.operation}`}
                      dataSource={rbacConfig.accessControlMatrix}
                      columns={[
                        { title: "Resource", dataIndex: "resource" },
                        { title: "Operation", dataIndex: "operation" },
                        { title: "Student", dataIndex: "student" },
                        { title: "Lecturer", dataIndex: "lecturer" },
                        { title: "Registrar", dataIndex: "registrar" },
                        { title: "Auditor", dataIndex: "auditor" },
                        { title: "SysAdmin", dataIndex: "admin" },
                      ]}
                    />
                  </div>
                  <div>
                    <h4 className="text-sm font-extrabold text-ink-heading mb-2">
                      Current User-to-Role Assignments (Password Hashes Omitted)
                    </h4>
                    <SWTTable
                      rowKey="user_id"
                      dataSource={rbacConfig.assignments}
                      columns={[
                        { title: "Username", dataIndex: "username" },
                        { title: "Full Name", dataIndex: "full_name" },
                        {
                          title: "Account Status",
                          dataIndex: "is_active",
                          render: (v: boolean) => (
                            <SWTBadge variant="light" color={v ? "success" : "error"} size="sm">
                              {v ? "ACTIVE" : "DISABLED"}
                            </SWTBadge>
                          ),
                        },
                        {
                          title: "Assigned Roles",
                          dataIndex: "roles",
                          render: (roles: string[]) => roles.join(", "),
                        },
                      ]}
                    />
                  </div>
                </div>
              ) : null,
            },
          ]}
        />
      </SWTCard>
    </SWTPageContainer>
  );
}
