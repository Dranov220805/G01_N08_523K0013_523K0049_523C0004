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
import SWTBadge from "@/src/@core/component/SWTBadge";
import { showNotificationError, showNotificationSuccess } from "@/src/@core/utils/message";
import { ursApi } from "@/src/client/api";

interface StudentProfile {
  id: number;
  student_code: string;
  full_name: string;
  major: string;
  cohort: string;
  email: string;
  phone: string;
  address: string;
}

export default function StudentPortalPage() {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [grades, setGrades] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = SWTForm.useForm();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, gRes] = await Promise.all([
        ursApi.get<{ data: StudentProfile }>("/api/my/profile"),
        ursApi.get<{ data: any[] }>("/api/my/grades"),
      ]);
      setProfile(pRes.data);
      setGrades(gRes.data);
    } catch (err: any) {
      showNotificationError(err?.message || "Failed to load student records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openEditContact = () => {
    if (!profile) return;
    form.setFieldsValue({
      email: profile.email,
      phone: profile.phone,
      address: profile.address,
    });
    setEditOpen(true);
  };

  const handleSaveContact = async (values: { email: string; phone: string; address: string }) => {
    setSaving(true);
    try {
      const res = await ursApi.patch<{ data: StudentProfile }>("/api/my/contact", values);
      setProfile(res.data);
      setEditOpen(false);
      showNotificationSuccess("Contact information updated.");
    } catch (err: any) {
      showNotificationError(err?.message || "Update rejected.");
    } finally {
      setSaving(false);
    }
  };

  const gradeColumns = [
    {
      title: "Course Code",
      dataIndex: "course_code",
      key: "course_code",
      render: (val: string) => <span className="font-mono font-bold text-ink-heading">{val}</span>,
    },
    { title: "Course Title", dataIndex: "course_title", key: "course_title" },
    { title: "Semester", dataIndex: "semester", key: "semester" },
    { title: "Credits", dataIndex: "credits", key: "credits" },
    {
      title: "Midterm (40%)",
      dataIndex: "midterm_score",
      key: "midterm_score",
      render: (v: string | null) => (v !== null ? Number(v).toFixed(2) : "—"),
    },
    {
      title: "Final (60%)",
      dataIndex: "final_score",
      key: "final_score",
      render: (v: string | null) => (v !== null ? Number(v).toFixed(2) : "—"),
    },
    {
      title: "Total",
      dataIndex: "total_score",
      key: "total_score",
      render: (v: string | null) =>
        v !== null ? <span className="font-bold text-ink-heading">{Number(v).toFixed(2)}</span> : "—",
    },
    {
      title: "Letter Grade",
      dataIndex: "letter_grade",
      key: "letter_grade",
      render: (v: string | null) =>
        v ? (
          <SWTBadge variant="light" color={v === "F" ? "error" : "success"} size="sm">
            {v}
          </SWTBadge>
        ) : (
          <SWTBadge variant="light" color="light" size="sm">
            In Progress
          </SWTBadge>
        ),
    },
  ];

  return (
    <SWTPageContainer>
      <SWTSectionHeader
        title="My Student Profile & Academic Grades"
        description="Scoped strictly to your own student record (server-verified ownership: profile.user_id === session.user_id)"
      >
        {profile && (
          <div className="flex items-center gap-2">
            <a
              href={`/api/students/${profile.id}/card`}
              target="_blank"
              rel="noreferrer"
            >
              <SWTButton variant="outline" size="md">
                Printable HTML Record
              </SWTButton>
            </a>
            <SWTButton variant="primary" size="md" onClick={openEditContact}>
              Update Contact Info
            </SWTButton>
          </div>
        )}
      </SWTSectionHeader>

      <SWTCard loading={loading}>
        {profile && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <div>
              <span className="text-xs font-bold uppercase text-ink-soft">Student Code</span>
              <p className="text-base font-mono font-bold text-primary mt-0.5">
                {profile.student_code}
              </p>
            </div>
            <div>
              <span className="text-xs font-bold uppercase text-ink-soft">Full Name</span>
              <p className="text-base font-bold text-ink-heading mt-0.5">{profile.full_name}</p>
            </div>
            <div>
              <span className="text-xs font-bold uppercase text-ink-soft">Major & Cohort</span>
              <p className="text-sm font-semibold text-ink mt-0.5">
                {profile.major} ({profile.cohort})
              </p>
            </div>
            <div>
              <span className="text-xs font-bold uppercase text-ink-soft">Email</span>
              <p className="text-sm text-ink mt-0.5">{profile.email}</p>
            </div>
            <div>
              <span className="text-xs font-bold uppercase text-ink-soft">Phone</span>
              <p className="text-sm text-ink mt-0.5">{profile.phone || "—"}</p>
            </div>
            <div>
              <span className="text-xs font-bold uppercase text-ink-soft">Address (Output Encoded)</span>
              <p className="text-sm text-ink mt-0.5">{profile.address || "—"}</p>
            </div>
          </div>
        )}
      </SWTCard>

      <SWTCard loading={loading}>
        <h3 className="text-base font-extrabold text-ink-heading mb-3">
          My Course Enrollments & Grades
        </h3>
        <SWTTable rowKey="enrollment_id" columns={gradeColumns} dataSource={grades} />
      </SWTCard>

      <SWTModal
        title="Update My Contact Information"
        open={editOpen}
        closable
        footer={null}
        onCancel={() => setEditOpen(false)}
      >
        <p className="text-xs text-ink-soft mb-4">
          Students may update only contact fields (email, phone, address). Academic identity fields (student code, name, major) are immutable here.
        </p>
        <SWTForm form={form} layout="vertical" onFinish={handleSaveContact}>
          <SWTForm.Item
            name="email"
            label="Email Address"
            rules={[{ required: true, type: "email", message: "Enter a valid email" }]}
          >
            <SWTInput placeholder="student@tdtu.edu.vn" />
          </SWTForm.Item>
          <SWTForm.Item name="phone" label="Phone Number">
            <SWTInput placeholder="0901234567" />
          </SWTForm.Item>
          <SWTForm.Item
            name="address"
            label="Residential Address"
            rules={[{ required: true, message: "Address is required" }]}
          >
            <SWTInput placeholder="Enter address" />
          </SWTForm.Item>
          <div className="flex justify-end gap-2 mt-4">
            <SWTButton variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </SWTButton>
            <SWTButton variant="primary" htmlType="submit" loading={saving}>
              Save Changes
            </SWTButton>
          </div>
        </SWTForm>
      </SWTModal>
    </SWTPageContainer>
  );
}
