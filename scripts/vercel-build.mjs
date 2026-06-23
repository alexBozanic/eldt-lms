import { execSync } from "node:child_process";

execSync("npx prisma generate", { stdio: "inherit" });

const databaseUrl = process.env.DATABASE_URL ?? "";

if (!databaseUrl || databaseUrl.includes("localhost")) {
  console.error(
    "DATABASE_URL must be set to a hosted PostgreSQL URL before deploying."
  );
  console.error("Add it in the Vercel project settings, then redeploy.");
  process.exit(1);
}

// ELDT schema is applied via db push (legacy migrations are from the old app).
execSync("npx prisma db push --accept-data-loss", { stdio: "inherit" });
execSync("npm run build", { stdio: "inherit" });
