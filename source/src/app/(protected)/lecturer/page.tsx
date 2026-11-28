"use client";

import React, { useCallback, useEffect, useState } from "react";
import { InputNumber } from "antd";
import SWTPageContainer from "@/src/@core/component/SWTPageContainer";
import SWTSectionHeader from "@/src/@core/component/SWTSectionHeader";
import SWTCard from "@/src/@core/component/AntD/SWTCard";
import SWTButton from "@/src/@core/component/AntD/SWTButton";
import SWTTable from "@/src/@core/component/AntD/SWTTable";
import SWTSelect from "@/src/@core/component/AntD/SWTSelect";
import SWTModal from "@/src/@core/component/AntD/SWTModal";
import SWTForm from "@/src/@core/component/AntD/SWTForm";
import SWTBadge from "@/src/@core/component/SWTBadge";
import { showNotificationError, showNotificationSuccess } from "@/src/@core/utils/message";
import { ursApi, useAuth } from "@/src/client/api";

export default function LecturerPortalPage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState<any[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [roster, setRoster] = useState<any[]>([]);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [gradingRow, setGradingRow] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = SWTForm.useForm();

  useEffect(() => {
    ursApi
      .get<{ data: any[] }>("/api/courses")
      .then((res) => {
        setCourses(res.data);
        const firstAssigned = res.data.find((c) => c.is_assigned) || res.data[0];
        if (firstAssigned) setSelectedCourseId(firstAssigned.id);
      })
      .catch((err) => showNotificationError(err.message));
  }, []);

  const loadRoster = useCallback(async (courseId: number) => {
    setLoading(true);
    setRosterError(null);
    try {
      const res = await ursApi.get<{ data: any[] }>(`/api/courses/${courseId}/roster`);
      setRoster(res.data);
    } catch (err: any) {
      setRoster([]);
      setRosterError(err?.message || "Access denied for unassigned course.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedCourseId) loadRoster(selectedCourseId);
  }, [selectedCourseId, loadRoster]);

  const openGradeModal = (row: any) => {
    setGradingRow(row);
    form.setFieldsValue({
      midtermScore: row.midterm_score !== null ? Number(row.midterm_score) : 0,
      finalScore: row.final_score !== null ? Number(row.final_score) : 0,
    });
  };

  const handleSaveGrade = async (values: { midtermScore: number; finalScore: number }) => {
    if (!gradingRow || !selectedCourseId) return;
    setSaving(true);
    try {
      await ursApi.post(`/api/courses/${selectedCourseId}/grades`, {
        enrollmentId: gradingRow.enrollment_id,
        midtermScore: Number(values.midtermScore),
        finalScore: Number(values.finalScore),
      });
      showNotificationSuccess(`Grade saved and recorded in audit_logs.`);
      setGradingRow(null);
      loadRoster(selectedCourseId);
    } catch (err: any) {
      showNotificationError(err?.message || "Grade modification rejected.");
    } finally {
      setSaving(false);
    }
  };

  const selectedCourse = courses.find((c) => c.id === selectedCourseId);

  const columns = [
    {
      title: "Student Code",
      dataIndex: "student_code",
      key: "student_code",
      render: (v: string) => <span className="font-mono font-bold text-ink-heading">{v}</span>,
    },
    {
      title: "Student Name",
      dataIndex: "full_name",
      key: "full_name",
      render: (v: string, row: any) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold">{v}</span>
          {row.student_user_id === user?.id && (
            <SWTBadge variant="light" color="warning" size="sm">
              Self (SoD Blocked)
            </SWTBadge>
          )}
        </div>
      ),
    },
    { title: "Major", dataIndex: "major", key: "major" },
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
      title: "Total / Letter",
      key: "total",
      render: (_: any, row: any) =>
        row.total_score !== null ? (
          <span className="font-bold">
            {Number(row.total_score).toFixed(2)} ({row.letter_grade})
          </span>
        ) : (
          "—"
        ),
    },
    {
      title: "Action",
      key: "action",
      render: (_: any, row: any) => (
        <SWTButton variant="secondary" size="sm" onClick={() => openGradeModal(row)}>
          {row.grade_id ? "Update Grade" : "Enter Grade"}
        </SWTButton>
      ),
    },
  ];

  return (
    <SWTPageContainer>
      <SWTSectionHeader
        title="Lecturer Course Roster & Grade Management"
        description="Lecturers may view rosters and modify grades ONLY for courses explicitly assigned to them."
      />

      <SWTCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="w-full sm:max-w-md">
            <label className="block text-xs font-bold uppercase text-ink-soft mb-1.5">
              Select Course (Assigned vs. Unassigned Scope Test)
            </label>
            <SWTSelect
              value={selectedCourseId ?? undefined}
              allowClear={false}
              onChange={(val) => setSelectedCourseId(Number(val))}
              options={courses.map((c) => ({
                value: c.id,
                label: `${c.course_code} — ${c.title} ${
                  c.is_assigned ? "[ASSIGNED TO YOU]" : "[UNASSIGNED]"
                }`,
              }))}
            />
          </div>

          {selectedCourse && (
            <SWTBadge
              variant="light"
              color={selectedCourse.is_assigned ? "success" : "error"}
              size="md"
            >
              {selectedCourse.is_assigned
                ? `Assigned Lecturer for ${selectedCourse.course_code}`
                : `Not Assigned to ${selectedCourse.course_code} (Server Will Deny)`}
            </SWTBadge>
          )}
        </div>
      </SWTCard>

      {rosterError ? (
        <SWTCard>
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-800">
            <p className="font-extrabold text-sm">403 Server-Side Record Scope Rejection</p>
            <p className="text-xs mt-1">{rosterError}</p>
            <p className="text-xs mt-2 font-mono text-rose-600">
              Audit event RECORD_ACCESS_REJECTED has been recorded in audit_logs.
            </p>
          </div>
        </SWTCard>
      ) : (
        <SWTCard loading={loading}>
          <h3 className="text-base font-extrabold text-ink-heading mb-3">
            Enrolled Students — {selectedCourse?.course_code}
          </h3>
          <SWTTable rowKey="enrollment_id" columns={columns} dataSource={roster} />
        </SWTCard>
      )}

      <SWTModal
        title={`Record Grade — ${gradingRow?.full_name || ""} (${gradingRow?.student_code || ""})`}
        open={Boolean(gradingRow)}
        closable
        footer={null}
        onCancel={() => setGradingRow(null)}
      >
        <p className="text-xs text-ink-soft mb-4">
          Valid scores must be numeric between 0.00 and 10.00. Every allowed or rejected grade modification is logged to the append-only audit log.
        </p>
        <SWTForm form={form} layout="vertical" onFinish={handleSaveGrade}>
          <SWTForm.Item
            name="midtermScore"
            label="Midterm Score (0.00 – 10.00)"
            rules={[{ required: true, message: "Enter midterm score" }]}
          >
            <InputNumber min={0} max={10} step={0.25} className="!w-full" size="large" />
          </SWTForm.Item>
          <SWTForm.Item
            name="finalScore"
            label="Final Score (0.00 – 10.00)"
            rules={[{ required: true, message: "Enter final score" }]}
          >
            <InputNumber min={0} max={10} step={0.25} className="!w-full" size="large" />
          </SWTForm.Item>
          <div className="flex justify-end gap-2 mt-4">
            <SWTButton variant="outline" onClick={() => setGradingRow(null)}>
              Cancel
            </SWTButton>
            <SWTButton variant="primary" htmlType="submit" loading={saving}>
              Submit Grade
            </SWTButton>
          </div>
        </SWTForm>
      </SWTModal>
    </SWTPageContainer>
  );
}
