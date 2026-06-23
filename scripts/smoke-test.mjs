/**
 * Pre-publish API smoke tests. Run with dev server: npm run dev
 * Usage: npm run test:smoke
 */
import "dotenv/config";

const BASE = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";

/** @type {{ name: string; ok: boolean; detail?: string }[]} */
const results = [];

function pass(name, detail) {
  results.push({ name, ok: true, detail });
  console.log(`✓ ${name}${detail ? ` — ${detail}` : ""}`);
}

function fail(name, detail) {
  results.push({ name, ok: false, detail });
  console.error(`✗ ${name}${detail ? ` — ${detail}` : ""}`);
}

async function json(method, path, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

async function login(email, password) {
  const { res, data } = await json("POST", "/api/auth/login", { email, password });
  if (!res.ok) throw new Error(`Login failed for ${email}: ${data.error ?? res.status}`);
  return data;
}

async function main() {
  console.log(`\nSmoke tests against ${BASE}\n`);

  // Health: server reachable
  try {
    const res = await fetch(`${BASE}/`);
    if (res.ok) pass("Server reachable");
    else fail("Server reachable", `HTTP ${res.status}`);
  } catch (e) {
    fail("Server reachable", e instanceof Error ? e.message : "connection refused");
    console.error("\nStart the dev server first: npm run dev\n");
    process.exit(1);
  }

  // Join: valid demo code
  {
    const { res, data } = await json("GET", "/api/join/DEMOSCHL");
    if (res.ok && data.school?.name && (data.courses?.length ?? 0) > 0) {
      pass("Join API valid code", `${data.school.name}, ${data.courses.length} courses`);
    } else {
      fail("Join API valid code", JSON.stringify(data));
    }
  }

  // Join: invalid code
  {
    const { res } = await json("GET", "/api/join/INVALID99");
    if (res.status === 404) pass("Join API rejects invalid code");
    else fail("Join API rejects invalid code", `HTTP ${res.status}`);
  }

  // Join: code with dash
  {
    const { res, data } = await json("GET", "/api/join/DEMO-SCHL");
    if (res.ok && data.school?.name) pass("Join API accepts dashed code");
    else fail("Join API accepts dashed code", JSON.stringify(data));
  }

  // Auth: all demo roles
  let instructorToken = "";
  let studentToken = "";
  let adminToken = "";

  try {
    const instructor = await login("instructor@demo.cdlschool.com", "password123");
    instructorToken = instructor.token;
    if (instructor.user.role === "INSTRUCTOR") pass("Instructor login");
    else fail("Instructor login", `role=${instructor.user.role}`);
  } catch (e) {
    fail("Instructor login", e instanceof Error ? e.message : "");
  }

  try {
    const student = await login("student@demo.cdlschool.com", "password123");
    studentToken = student.token;
    if (student.user.role === "STUDENT") pass("Student login");
    else fail("Student login", `role=${student.user.role}`);
  } catch (e) {
    fail("Student login", e instanceof Error ? e.message : "");
  }

  try {
    const admin = await login("admin@eldt.local", "admin123456");
    adminToken = admin.token;
    if (admin.user.role === "PLATFORM_ADMIN") pass("Platform admin login");
    else fail("Platform admin login", `role=${admin.user.role}`);
  } catch (e) {
    fail("Platform admin login", e instanceof Error ? e.message : "");
  }

  // Instructor dashboard: signup code
  if (instructorToken) {
    const { res, data } = await json("GET", "/api/dashboard/school", undefined, instructorToken);
    if (res.ok && data.school?.signupCode) {
      pass("Dashboard school API returns signup code", data.school.signupCode);
    } else {
      fail("Dashboard school API returns signup code", JSON.stringify(data));
    }
  }

  // Instructor dashboard: students with progress
  if (instructorToken) {
    const { res, data } = await json("GET", "/api/dashboard/students", undefined, instructorToken);
    const students = data.students ?? [];
    const hasProgress = students.some((s) => (s.enrollments?.length ?? 0) > 0);
    if (res.ok && students.length > 0 && hasProgress) {
      pass("Dashboard students API", `${students.length} student(s) with enrollments`);
    } else if (res.ok && students.length > 0) {
      pass("Dashboard students API", `${students.length} student(s) (no enrollments yet)`);
    } else {
      fail("Dashboard students API", JSON.stringify(data));
    }
  }

  // Student learn API
  if (studentToken) {
    const { res, data } = await json("GET", "/api/learn/enrollments", undefined, studentToken);
    const views = data.courseViews ?? [];
    const withModules = views.some((v) => (v.course?.modules?.length ?? 0) > 0);
    if (res.ok && views.length > 0 && withModules) {
      pass("Student learn API", `${views.length} courses with modules`);
    } else {
      fail("Student learn API", JSON.stringify({ status: res.status, views: views.length }));
    }
  }

  // Auth isolation: student cannot access dashboard
  if (studentToken) {
    const { res } = await json("GET", "/api/dashboard/students", undefined, studentToken);
    if (res.status === 403) pass("Student blocked from instructor dashboard API");
    else fail("Student blocked from instructor dashboard API", `HTTP ${res.status}`);
  }

  // Auth isolation: instructor cannot access learn as student role check is on API
  if (instructorToken) {
    const { res } = await json("GET", "/api/learn/enrollments", undefined, instructorToken);
    if (res.status === 403) pass("Instructor blocked from student learn API");
    else fail("Instructor blocked from student learn API", `HTTP ${res.status}`);
  }

  // Platform admin schools list
  if (adminToken) {
    const { res, data } = await json("GET", "/api/admin/schools", undefined, adminToken);
    if (res.ok && (data.schools?.length ?? 0) > 0) {
      pass("Admin schools API", `${data.schools.length} schools`);
    } else {
      fail("Admin schools API", JSON.stringify(data));
    }
  }

  // Bad login
  {
    const { res } = await json("POST", "/api/auth/login", { email: "bad@test.com", password: "wrong" });
    if (res.status === 401) pass("Login rejects bad credentials");
    else fail("Login rejects bad credentials", `HTTP ${res.status}`);
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  if (failed.length) {
    console.error("\nFailed:");
    failed.forEach((f) => console.error(`  - ${f.name}: ${f.detail ?? ""}`));
    process.exit(1);
  }
  console.log("\nAll smoke tests passed.\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
