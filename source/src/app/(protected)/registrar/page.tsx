"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Tabs } from "antd";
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
import { ursApi } from "@/src/client/api";

export default function RegistrarPortalPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [studentForm] = SWTForm.useForm();
  const [enrollForm] = SWTForm.useForm();

  const loadAll = useCallback(async (q = "") => {
    setLoading(true);
    try {
      const [sRes, cRes, eRes, gRes] = await Promise.all([
        ursApi.get<{ data: any[] }>(`/api/students?q=${encodeURIComponent(q)}`),
        ursApi.get<{ data: any[] }>("/api/courses"),
        ursApi.get<{ data: any[] }>("/api/enrollments"),
        ursApi.get<{ data: any[] }>("/api/grades"),
      ]);
      setStudents(sRes.data);
      setCourses(cRes.data);
      setEnrollments(eRes.data);
      setGrades(gRes.data);
    } catch (err: any) {
      showNotificationError(err?.message || "Failed to load registrar records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreateStudent = () => {
    setEditingStudent(null);
    studentForm.resetFields();
    studentForm.setFieldsValue({ cohort: "2026" });
    setStudentModalOpen(true);
  };

  const openEditStudent = (row: any) => {
    setEditingStudent(row);
    studentForm.setFieldsValue({
      studentCode: row.student_code,
      fullName: row.full_name,
      major: row.major,
      cohort: row.cohort,
      email: row.email,
      phone: row.phone,
      address: row.address,
    });
    setStudentModalOpen(true);
  };

  const handleSaveStudent = async (values: any) => {
    setSaving(true);
    try {
      if (editingStudent) {
        await ursApi.put(`/api/students/${editingStudent.id}`, values);
        showNotificationSuccess("Student record updated.");
      } else {
        await ursApi.post("/api/students", values);
        showNotificationSuccess("Student record created.");
      }
      setStudentModalOpen(false);
      loadAll(searchQuery);
    } catch (err: any) {
      showNotificationError(err?.message || "Failed to save student record.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateEnrollment = async (values: { studentId: number; courseId: number }) => {
    setSaving(true);
    try {
      await ursApi.post("/api/enrollments", values);
      showNotificationSuccess("Student enrolled successfully.");
      setEnrollModalOpen(false);
      enrollForm.resetFields();
      loadAll(searchQuery);
    } catch (err: any) {
      showNotificationError(err?.message || "Enrollment failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveEnrollment = async (enrollmentId: number) => {
    try {
      await ursApi.del(`/api/enrollments/${enrollmentId}`);
      showNotificationSuccess("Enrollment removed.");
      loadAll(searchQuery);
    } catch (err: any) {
      showNotificationError(err?.message || "Cannot remove enrollment.");
    }
  };

  return (
    <SWTPageContainer>
      <SWTSectionHeader
        title="Office of the Registrar"
        description="Manage student profiles and course enrollments; view academic grades (Separation of Duties: grade modification is prohibited)."
      >
        <div className="flex items-center gap-2">
          <SWTButton variant="outline" onClick={() => setEnrollModalOpen(true)}>
            + Enroll Student
          </SWTButton>
          <SWTButton variant="primary" onClick={openCreateStudent}>
            + New Student Record
          </SWTButton>
        </div>
      </SWTSectionHeader>

      <SWTCard loading={loading}>
        <Tabs
          items={[
            {
              key: "students",
              label: `Student Profiles (${students.length})`,
              children: (
                <div>
                  <div className="mb-4 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
                    <div className="w-full sm:max-w-md flex gap-2">
                      <SWTInput
                        value={searchQuery}
                        onChange={(v: any) => setSearchQuery(typeof v === "string" ? v : v?.target?.value ?? "")}
                        placeholder="Parameterized search by code, name, or major..."
                      />
                      <SWTButton variant="secondary" onClick={() => loadAll(searchQuery)}>
                        Search
                      </SWTButton>
                    </div>
                  </div>
                  <SWTTable
                    rowKey="id"
                    dataSource={students}
                    columns={[
                      {
                        title: "Code",
                        dataIndex: "student_code",
                        render: (v: string) => <span className="font-mono font-bold">{v}</span>,
                      },
                      { title: "Full Name", dataIndex: "full_name" },
                      { title: "Major", dataIndex: "major" },
                      { title: "Email", dataIndex: "email" },
                      { title: "Address (Escaped)", dataIndex: "address" },
                      {
                        title: "Actions",
                        render: (_: any, row: any) => (
                          <SWTButton variant="outline" size="sm" onClick={() => openEditStudent(row)}>
                            Edit Record
                          </SWTButton>
                        ),
                      },
                    ]}
                  />
                </div>
              ),
            },
            {
              key: "enrollments",
              label: `Course Enrollments (${enrollments.length})`,
              children: (
                <SWTTable
                  rowKey="id"
                  dataSource={enrollments}
                  columns={[
                    { title: "Student Code", dataIndex: "student_code" },
                    { title: "Student Name", dataIndex: "student_name" },
                    {
                      title: "Course",
                      render: (_: any, r: any) => `${r.course_code} — ${r.course_title}`,
                    },
                    { title: "Semester", dataIndex: "semester" },
                    {
                      title: "Grade Status",
                      render: (_: any, r: any) =>
                        r.letter_grade ? (
                          <SWTBadge variant="light" color="success" size="sm">
                            Graded ({r.letter_grade})
                          </SWTBadge>
                        ) : (
                          <SWTBadge variant="light" color="light" size="sm">
                            Ungraded
                          </SWTBadge>
                        ),
                    },
                    {
                      title: "Action",
                      render: (_: any, r: any) =>
                        !r.letter_grade ? (
                          <SWTButton
                            variant="outline"
                            size="sm"
                            onClick={() => handleRemoveEnrollment(r.id)}
                          >
                            Drop
                          </SWTButton>
                        ) : (
                          <span className="text-xs text-ink-soft">Locked</span>
                        ),
                    },
                  ]}
                />
              ),
            },
            {
              key: "grades",
              label: `Grades Transcript View (Read-Only)`,
              children: (
                <div>
                  <div className="mb-3 flex items-center gap-2">
                    <SWTBadge variant="light" color="warning" size="sm">
                      Read-Only Access
                    </SWTBadge>
                    <span className="text-xs text-ink-soft">
                      Registrars may inspect grades for transcript issuance, but any grade modification request is rejected (403) and logged.
                    </span>
                  </div>
                  <SWTTable
                    rowKey="enrollment_id"
                    dataSource={grades}
                    columns={[
                      { title: "Course", dataIndex: "course_code" },
                      { title: "Student Code", dataIndex: "student_code" },
                      { title: "Student Name", dataIndex: "student_name" },
                      { title: "Midterm", dataIndex: "midterm_score", render: (v: any) => v ?? "—" },
                      { title: "Final", dataIndex: "final_score", render: (v: any) => v ?? "—" },
                      { title: "Total", dataIndex: "total_score", render: (v: any) => v ?? "—" },
                      {
                        title: "Letter",
                        dataIndex: "letter_grade",
                        render: (v: any) =>
                          v ? (
                            <SWTBadge variant="light" color="success" size="sm">
                              {v}
                            </SWTBadge>
                          ) : (
                            "—"
                          ),
                      },
                      {
                        title: "Updated By",
                        dataIndex: "updated_by_username",
                        render: (v: any) => (v ? `@${v}` : "—"),
                      },
                    ]}
                  />
                </div>
              ),
            },
          ]}
        />
      </SWTCard>

      <SWTModal
        title={editingStudent ? "Update Student Record" : "Create Student Record"}
        open={studentModalOpen}
        closable
        footer={null}
        onCancel={() => setStudentModalOpen(false)}
      >
        <SWTForm form={studentForm} layout="vertical" onFinish={handleSaveStudent}>
          <SWTForm.Item name="studentCode" label="Student Code" rules={[{ required: true }]}>
            <SWTInput placeholder="SV2026010" />
          </SWTForm.Item>
          <SWTForm.Item name="fullName" label="Full Name" rules={[{ required: true }]}>
            <SWTInput placeholder="Student full name" />
          </SWTForm.Item>
          <SWTForm.Item name="major" label="Academic Major" rules={[{ required: true }]}>
            <SWTInput placeholder="Information Security" />
          </SWTForm.Item>
          <SWTForm.Item name="cohort" label="Cohort" rules={[{ required: true }]}>
            <SWTInput placeholder="2026" />
          </SWTForm.Item>
          <SWTForm.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}>
            <SWTInput placeholder="student@tdtu.edu.vn" />
          </SWTForm.Item>
          <SWTForm.Item name="phone" label="Phone">
            <SWTInput placeholder="0901234567" />
          </SWTForm.Item>
          <SWTForm.Item name="address" label="Address">
            <SWTInput placeholder="Address" />
          </SWTForm.Item>
          <div className="flex justify-end gap-2 mt-4">
            <SWTButton variant="outline" onClick={() => setStudentModalOpen(false)}>
              Cancel
            </SWTButton>
            <SWTButton variant="primary" htmlType="submit" loading={saving}>
              Save Student Record
            </SWTButton>
          </div>
        </SWTForm>
      </SWTModal>

      <SWTModal
        title="Enroll Student in Course"
        open={enrollModalOpen}
        closable
        footer={null}
        onCancel={() => setEnrollModalOpen(false)}
      >
        <SWTForm form={enrollForm} layout="vertical" onFinish={handleCreateEnrollment}>
          <SWTForm.Item name="studentId" label="Student" rules={[{ required: true }]}>
            <SWTSelect
              options={students.map((s) => ({
                value: s.id,
                label: `${s.student_code} — ${s.full_name}`,
              }))}
            />
          </SWTForm.Item>
          <SWTForm.Item name="courseId" label="Course" rules={[{ required: true }]}>
            <SWTSelect
              options={courses.map((c) => ({
                value: c.id,
                label: `${c.course_code} — ${c.title} (${c.semester})`,
              }))}
            />
          </SWTForm.Item>
          <div className="flex justify-end gap-2 mt-4">
            <SWTButton variant="outline" onClick={() => setEnrollModalOpen(false)}>
              Cancel
            </SWTButton>
            <SWTButton variant="primary" htmlType="submit" loading={saving}>
              Confirm Enrollment
            </SWTButton>
          </div>
        </SWTForm>
      </SWTModal>
    </SWTPageContainer>
  );
}
