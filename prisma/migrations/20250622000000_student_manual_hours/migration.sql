-- AlterTable
ALTER TABLE "students" ADD COLUMN "manual_theory_minutes" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "students" ADD COLUMN "manual_range_minutes" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "students" ADD COLUMN "manual_road_minutes" INTEGER NOT NULL DEFAULT 0;
