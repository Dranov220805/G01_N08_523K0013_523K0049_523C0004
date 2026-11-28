"use client";

import React, { useCallback, useEffect, useState } from "react";
import SWTPageContainer from "@/src/@core/component/SWTPageContainer";
import SWTSectionHeader from "@/src/@core/component/SWTSectionHeader";
import SWTCard from "@/src/@core/component/AntD/SWTCard";
import SWTButton from "@/src/@core/component/AntD/SWTButton";
import SWTTable from "@/src/@core/component/AntD/SWTTable";
import SWTModal from "@/src/@core/component/AntD/SWTModal";
import SWTForm from "@/src/@core/component/AntD/SWTForm";
import SWTInput from "@/src/@core/component/AntD/SWTInput";
import SWTSelect from "@/src/@core/component/AntD/SWTSelect";
import SWTBadge from "@/src/@core/component/SWTBadge";
import { showNotificationError, showNotificationSuccess } from "@/src/@core/utils/message";
import { ursApi, useAuth, type RoleName } from "@/src/client/api";
import { ROLE_BADGE_COLOR } from "@/src/client/routes";

const ALL_ROLES: RoleName[] = [
  "STUDENT",
  "LECTURER",
  "REGISTRAR",
  "SECURITY_AUDITOR",
  "SYSTEM_ADMIN",
];

export default function SystemAdminPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [roleModalUser, setRoleModalUser] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  const [createForm] = SWTForm.useForm();
  const [roleForm] = SWTForm.useForm();

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await ursApi.get<{ data: any[] }>("/api/admin/users");
      setUsers(res.data);
    } catch (err: any) {
      showNotificationError(err?.message || "Failed to load user accounts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (values: any) => {
    setSaving(true);
    try {
      await ursApi.post("/api/admin/users", values);
      showNotificationSuccess("User created with Argon2id password hash.");
      setCreateOpen(false);
      createForm.resetFields();
      loadUsers();
    } catch (err: any) {
      showNotificationError(err?.message || "Could not create user.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (row: any) => {
    try {
      await ursApi.patch(`/api/admin/users/${row.id}/status`, {
        isActive: !row.is_active,
      });
      showNotificationSuccess(
        !row.is_active
          ? `Enabled @${row.username}`
          : `Disabled @${row.username} and revoked active sessions.`
      );
      loadUsers();
    } catch (err: any) {
      showNotificationError(err?.message || "Failed to change account status.");
    }
  };

  const handleAssignRole = async (values: { role: RoleName }) => {
    if (!roleModalUser) return;
    setSaving(true);
    try {
      await ursApi.post(`/api/admin/users/${roleModalUser.id}/roles`, {
        role: values.role,
      });
      showNotificationSuccess(`Assigned ${values.role} to @${roleModalUser.username}.`);
      setRoleModalUser(null);
      roleForm.resetFields();
      loadUsers();
    } catch (err: any) {
      showNotificationError(err?.message || "Role assignment rejected by SoD policy.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveRole = async (userId: number, role: RoleName) => {
    try {
      await ursApi.del(`/api/admin/users/${userId}/roles/${role}`);
      showNotificationSuccess(`Removed role ${role}.`);
      loadUsers();
    } catch (err: any) {
      showNotificationError(err?.message || "Could not remove role.");
    }
  };

  return (
    <SWTPageContainer>
      <SWTSectionHeader
        title="User Account & Role Administration"
        description="Manage accounts and RBAC assignments. Separation of Duties enforced: System Administrators do not receive automatic access to academic records or grades."
      >
        <SWTButton variant="primary" onClick={() => setCreateOpen(true)}>
          + Create User Account
        </SWTButton>
      </SWTSectionHeader>

      <SWTCard loading={loading}>
        <SWTTable
          rowKey="id"
          dataSource={users}
          columns={[
            {
              title: "ID",
              dataIndex: "id",
              width: 60,
              render: (v: number) => <span className="font-mono text-xs">#{v}</span>,
            },
            {
              title: "Username",
              dataIndex: "username",
              render: (v: string) => <span className="font-mono font-bold text-ink-heading">@{v}</span>,
            },
            { title: "Full Name", dataIndex: "full_name" },
            {
              title: "Status",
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
              render: (roles: RoleName[], row: any) => (
                <div className="flex flex-wrap gap-1.5 items-center">
                  {roles.map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center gap-1 rounded-full bg-surface-muted border border-border-subtle px-2.5 py-0.5 text-xs font-mono font-bold"
                    >
                      {r}
                      {!(row.id === currentUser?.id && r === "SYSTEM_ADMIN") && (
                        <button
                          type="button"
                          onClick={() => handleRemoveRole(row.id, r)}
                          className="ml-1 text-rose-500 hover:text-rose-700 font-bold"
                          title={`Remove ${r}`}
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              ),
            },
            {
              title: "Actions",
              render: (_: any, row: any) => (
                <div className="flex items-center gap-2">
                  <SWTButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setRoleModalUser(row);
                      roleForm.resetFields();
                    }}
                  >
                    + Assign Role
                  </SWTButton>
                  {row.id !== currentUser?.id && (
                    <SWTButton
                      variant="outline"
                      size="sm"
                      onClick={() => handleToggleStatus(row)}
                    >
                      {row.is_active ? "Disable" : "Enable"}
                    </SWTButton>
                  )}
                </div>
              ),
            },
          ]}
        />
      </SWTCard>

      <SWTModal
        title="Create New User Account"
        open={createOpen}
        closable
        footer={null}
        onCancel={() => setCreateOpen(false)}
      >
        <p className="text-xs text-ink-soft mb-4">
          Passwords are hashed immediately on the server using Argon2id (m=19456 KiB, t=2, p=1) and never stored or logged in plaintext.
        </p>
        <SWTForm form={createForm} layout="vertical" onFinish={handleCreateUser}>
          <SWTForm.Item name="username" label="Username" rules={[{ required: true }]}>
            <SWTInput placeholder="e.g. lecturer3" />
          </SWTForm.Item>
          <SWTForm.Item name="fullName" label="Full Name" rules={[{ required: true }]}>
            <SWTInput placeholder="Full name" />
          </SWTForm.Item>
          <SWTForm.Item
            name="password"
            label="Initial Password (min 8 chars)"
            rules={[{ required: true, min: 8 }]}
          >
            <SWTInput.Password maxLength={128} placeholder="Strong password" />
          </SWTForm.Item>
          <SWTForm.Item name="roles" label="Initial Role(s)" rules={[{ required: true }]}>
            <SWTSelect
              mode="multiple"
              options={ALL_ROLES.map((r) => ({ value: r, label: r }))}
            />
          </SWTForm.Item>
          <div className="flex justify-end gap-2 mt-4">
            <SWTButton variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </SWTButton>
            <SWTButton variant="primary" htmlType="submit" loading={saving}>
              Create User
            </SWTButton>
          </div>
        </SWTForm>
      </SWTModal>

      <SWTModal
        title={`Assign Role to @${roleModalUser?.username || ""}`}
        open={Boolean(roleModalUser)}
        closable
        footer={null}
        onCancel={() => setRoleModalUser(null)}
      >
        <p className="text-xs text-ink-soft mb-4">
          Static Separation-of-Duties rules prohibit combining SYSTEM_ADMIN with SECURITY_AUDITOR, or REGISTRAR with LECTURER.
        </p>
        <SWTForm form={roleForm} layout="vertical" onFinish={handleAssignRole}>
          <SWTForm.Item name="role" label="Select Role" rules={[{ required: true }]}>
            <SWTSelect options={ALL_ROLES.map((r) => ({ value: r, label: r }))} />
          </SWTForm.Item>
          <div className="flex justify-end gap-2 mt-4">
            <SWTButton variant="outline" onClick={() => setRoleModalUser(null)}>
              Cancel
            </SWTButton>
            <SWTButton variant="primary" htmlType="submit" loading={saving}>
              Assign Role
            </SWTButton>
          </div>
        </SWTForm>
      </SWTModal>
    </SWTPageContainer>
  );
}
