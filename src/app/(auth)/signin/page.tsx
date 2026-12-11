"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { IBM_Plex_Mono } from "next/font/google";
import { motion, useReducedMotion } from "framer-motion";
import SWTForm from "@/src/@core/component/AntD/SWTForm";
import SWTInput from "@/src/@core/component/AntD/SWTInput";
import SWTButton from "@/src/@core/component/AntD/SWTButton";
import SWTBadge from "@/src/@core/component/SWTBadge";
import { showNotificationError, showNotificationSuccess } from "@/src/@core/utils/message";
import { setClientCsrfToken, ursApi, useAuth, type SessionUser } from "@/src/client/api";

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-signin-mono",
});

const DEMO_ACCOUNTS = [
  { role: "STUDENT", username: "student1", password: "Student1@2026!", hint: "Own profile, enrollments & grades; update own contact" },
  { role: "LECTURER", username: "lecturer1", password: "Lecturer1@2026!", hint: "Assigned CS101 roster & grade entry (blocked on CS202)" },
  { role: "REGISTRAR", username: "registrar1", password: "Registrar1@2026!", hint: "Manage students & enrollments; read-only grades" },
  { role: "SECURITY_AUDITOR", username: "auditor1", password: "Auditor1@2026!", hint: "Read-only append-only audit logs & RBAC matrix" },
  { role: "SYSTEM_ADMIN", username: "admin1", password: "Admin1@2026!", hint: "Manage users & roles; denied academic data access" },
  { role: "ADMIN + LECTURER", username: "dual_admin_lec", password: "DualRole@2026!", hint: "Multi-role union scoped strictly to CS101" },
] as const;

function CredentialRibbon() {
  return (
    <aside
      aria-label="Security Access Ribbon"
      className={`${ibmPlexMono.variable} flex w-9 shrink-0 flex-col items-center justify-between border border-ink-heading bg-ink-heading px-1 py-3 text-white sm:w-10 sm:py-4 rounded-l-2xl`}
    >
      <span
        className="font-[family-name:var(--font-signin-mono)] text-[11px] font-medium tracking-[0.22em] uppercase text-primary"
        style={{ writingMode: "vertical-rl", textOrientation: "mixed" }}
      >
        ARGON2ID
      </span>
      <span
        className="font-[family-name:var(--font-signin-mono)] text-[11px] tracking-[0.18em] text-ink-soft uppercase"
        style={{ writingMode: "vertical-rl", textOrientation: "mixed" }}
      >
        RBAC · ABAC
      </span>
      <span
        className="font-[family-name:var(--font-signin-mono)] text-[11px] tracking-[0.18em] text-ink-muted uppercase"
        style={{ writingMode: "vertical-rl", textOrientation: "mixed" }}
      >
        DEFAULT DENY
      </span>
    </aside>
  );
}

export default function SignInPage() {
  const [form] = SWTForm.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [errorAlert, setErrorAlert] = useState<string | null>(null);
  const { refreshSession } = useAuth();
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  const onFinish = async (values: { username: string; password: string }) => {
    setSubmitting(true);
    setErrorAlert(null);
    try {
      const res = await ursApi.post<{
        status: string;
        data: { user: SessionUser; csrfToken: string };
      }>("/api/auth/login", {
        username: values.username,
        password: values.password,
      });
      setClientCsrfToken(res.data.csrfToken);
      await refreshSession();
      showNotificationSuccess(`Authenticated as ${res.data.user.fullName}`);
      router.replace("/dashboard");
    } catch (err: any) {
      const msg = err?.message || "Invalid username or password.";
      setErrorAlert(msg);
      showNotificationError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = (username: string, password: string) => {
    setErrorAlert(null);
    form.setFieldsValue({ username, password });
  };

  const entrance = (delay: number) =>
    reduceMotion
      ? { initial: false as const, animate: { opacity: 1 } }
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.3, delay },
        };

  return (
    <main className="min-h-screen bg-canvas text-ink flex items-center justify-center">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:grid lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-8 lg:px-8">
        <div className="order-1 flex flex-col justify-center">
          <div className="flex items-stretch">
            <motion.div {...entrance(0)} className="flex">
              <CredentialRibbon />
            </motion.div>

            <motion.div {...entrance(0.06)} className="min-w-0 flex-1">
              <div className="border border-border-subtle bg-white rounded-r-2xl p-6 sm:p-8 shadow-md">
                <div className="mb-6">
                  <p className="text-xs font-bold text-primary uppercase tracking-wider">
                    Ton Duc Thang University · Faculty of IT
                  </p>
                  <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink-heading font-heading">
                    University Records System
                  </h1>
                  <p className="mt-1.5 text-sm text-ink">
                    Sign in with your institutional account. All access decisions and security events are verified and logged server-side.
                  </p>
                </div>

                {errorAlert && (
                  <div
                    role="alert"
                    className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
                  >
                    {errorAlert}
                  </div>
                )}

                <SWTForm form={form} onFinish={onFinish} layout="vertical" requiredMark={false}>
                  <SWTForm.Item
                    name="username"
                    label={<span className="text-ink-heading font-semibold text-sm">Username</span>}
                    rules={[{ required: true, message: "Please enter your username" }]}
                  >
                    <SWTInput
                      size="large"
                      placeholder="Enter username (e.g., student1)"
                      autoComplete="username"
                    />
                  </SWTForm.Item>

                  <SWTForm.Item
                    name="password"
                    label={<span className="text-ink-heading font-semibold text-sm">Password</span>}
                    extra={
                      <span className="text-xs text-ink-soft mt-1 block">
                        Verified with Argon2id; session bound to HttpOnly cookie + CSRF token.
                      </span>
                    }
                    rules={[{ required: true, message: "Please enter your password" }]}
                  >
                    <SWTInput.Password
                      size="large"
                      placeholder="Enter password"
                      maxLength={128}
                      autoComplete="current-password"
                    />
                  </SWTForm.Item>

                  <SWTButton
                    variant="primary"
                    htmlType="submit"
                    size="lg"
                    block
                    loading={submitting}
                    className="!h-11 !rounded-sm !text-base font-bold shadow-md mt-2"
                  >
                    Sign In Securely
                  </SWTButton>
                </SWTForm>
              </div>
            </motion.div>
          </div>
        </div>

        <motion.div {...entrance(0.12)} className="order-2">
          <section
            className={`${ibmPlexMono.variable} flex flex-col border border-border-subtle bg-white rounded-2xl overflow-hidden shadow-md`}
          >
            <header className="flex items-center justify-between gap-3 bg-ink-heading px-5 py-3.5">
              <div>
                <p className="text-lg font-extrabold text-white font-heading">
                  Role-Based Demo Accounts
                </p>
                <p className="text-xs text-ink-soft">
                  Click any seeded role below to pre-fill credentials for testing
                </p>
              </div>
              <SWTBadge variant="solid" color="primary" size="sm">
                G01 · N08
              </SWTBadge>
            </header>

            <div className="flex flex-col gap-2.5 p-4 sm:p-5 bg-surface-muted">
              {DEMO_ACCOUNTS.map((acc, idx) => (
                <button
                  key={acc.username}
                  type="button"
                  onClick={() => fillDemoAccount(acc.username, acc.password)}
                  className="text-left flex items-start gap-3 border border-border-subtle hover:border-primary bg-white hover:bg-primary-lighter/40 transition-all rounded-xl px-3.5 py-2.5 shadow-2xs cursor-pointer"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center bg-primary font-[family-name:var(--font-signin-mono)] text-xs font-bold text-white rounded-md mt-0.5">
                    0{idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-ink-heading">
                        {acc.username}
                      </span>
                      <span className="font-[family-name:var(--font-signin-mono)] text-[11px] font-bold text-primary">
                        {acc.role}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-ink">{acc.hint}</p>
                  </div>
                </button>
              ))}
              <p className="text-[11px] text-ink-soft px-1 pt-1">
                Disabled account test (<span className="font-mono font-semibold">disabled_student</span> /{" "}
                <span className="font-mono">Disabled@2026!</span>) is also seeded to demonstrate T03 rejection.
              </p>
            </div>
          </section>
        </motion.div>
      </div>
    </main>
  );
}
