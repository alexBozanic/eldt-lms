"use client";

import { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/components/auth/auth-provider";
import { AppShell } from "@/components/layout/app-shell";

type School = {
  id: string;
  name: string;
  tenant: { id: string; name: string; status: string; slug: string };
  _count: { students: number; courses: number };
};

export default function AdminPage() {
  const { authFetch, loading: authLoading } = useRequireAuth(["PLATFORM_ADMIN"]);
  const [schools, setSchools] = useState<School[]>([]);
  const [form, setForm] = useState({
    schoolName: "",
    instructorName: "",
    email: "",
    password: "",
  });

  const load = useCallback(() => {
    authFetch("/api/admin/schools")
      .then((r) => r.json())
      .then((d) => setSchools(d.schools ?? []));
  }, [authFetch]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  async function createSchool(e: React.FormEvent) {
    e.preventDefault();
    await authFetch("/api/admin/schools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setForm({ schoolName: "", instructorName: "", email: "", password: "" });
    load();
  }

  async function suspendSchool(tenantId: string) {
    await authFetch("/api/admin/schools", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId, status: "suspended" }),
    });
    load();
  }

  if (authLoading) return <div className="flex min-h-screen items-center justify-center">Loading…</div>;

  return (
    <AppShell title="Platform Admin">
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-surface-raised p-4">
          <h2 className="font-semibold">Create school + instructor</h2>
          <form onSubmit={createSchool} className="mt-4 space-y-3 text-sm">
            <input
              placeholder="School name"
              value={form.schoolName}
              onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
              className="w-full rounded border border-border px-2 py-1"
              required
            />
            <input
              placeholder="Instructor name"
              value={form.instructorName}
              onChange={(e) => setForm({ ...form, instructorName: e.target.value })}
              className="w-full rounded border border-border px-2 py-1"
              required
            />
            <input
              placeholder="Instructor email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded border border-border px-2 py-1"
              required
            />
            <input
              placeholder="Initial password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full rounded border border-border px-2 py-1"
            />
            <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-white">
              Create school
            </button>
          </form>
        </section>

        <section className="rounded-lg border border-border bg-surface-raised p-4">
          <h2 className="font-semibold">All schools ({schools.length})</h2>
          <div className="mt-4 space-y-3 text-sm">
            {schools.map((s) => (
              <div key={s.id} className="flex items-start justify-between rounded border border-border p-3">
                <div>
                  <p className="font-medium">{s.name}</p>
                  <p className="text-muted">
                    {s._count.students} students · {s._count.courses} courses · Tenant: {s.tenant.status}
                  </p>
                </div>
                {s.tenant.status === "active" && (
                  <button
                    type="button"
                    onClick={() => suspendSchool(s.tenant.id)}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Suspend
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
