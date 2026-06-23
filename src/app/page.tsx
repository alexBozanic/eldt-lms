import Link from "next/link";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
      <div className="w-full max-w-lg text-center">
        <h1 className="text-3xl font-semibold">ELDT Theory LMS</h1>
        <p className="mt-3 text-muted">
          Online CDL theory training for students and CDL schools.
        </p>

        <div className="mt-10 space-y-4 text-left">
          <div className="rounded-2xl border border-border bg-surface-raised p-6">
            <h2 className="text-lg font-semibold">I&apos;m a student</h2>
            <p className="mt-2 text-sm text-muted">
              Use the signup code from your CDL school to create an account, pick your course, and track your progress.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/signup" className="btn-primary">
                Enter signup code
              </Link>
              <Link href="/login" className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-surface">
                Sign in
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface-raised p-6">
            <h2 className="text-lg font-semibold">I&apos;m a CDL school</h2>
            <p className="mt-2 text-sm text-muted">
              Register your school, get a signup code, and share it with trainees.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/signup/school" className="btn-primary">
                Register your school
              </Link>
              <Link href="/login" className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-surface">
                Instructor sign in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
