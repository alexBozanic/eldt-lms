import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1);
}

/** Convert stored minutes to a display hours value */
export function minutesToHours(minutes: number): number {
  return Math.round((minutes / 60) * 10) / 10;
}

/** Convert user-entered hours to stored minutes */
export function hoursToMinutes(hours: number): number {
  return Math.round(hours * 60);
}

export function studentFullName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim();
}

export const SKILL_CATEGORIES = [
  "Pre-Trip",
  "Air Brakes",
  "Coupling",
  "Backing",
  "Range Maneuvers",
  "Road Driving",
  "Safety",
  "Test Readiness",
] as const;

export const DEFAULT_SKILLS: { name: string; category: string; sortOrder: number; isRequiredByDefault: boolean }[] = [
  { name: "Pre-trip inspection", category: "Pre-Trip", sortOrder: 1, isRequiredByDefault: true },
  { name: "In-cab inspection", category: "Pre-Trip", sortOrder: 2, isRequiredByDefault: true },
  { name: "Air brake check", category: "Air Brakes", sortOrder: 3, isRequiredByDefault: true },
  { name: "Coupling", category: "Coupling", sortOrder: 4, isRequiredByDefault: true },
  { name: "Uncoupling", category: "Coupling", sortOrder: 5, isRequiredByDefault: true },
  { name: "Straight-line backing", category: "Backing", sortOrder: 6, isRequiredByDefault: true },
  { name: "Offset backing", category: "Backing", sortOrder: 7, isRequiredByDefault: true },
  { name: "Alley dock", category: "Range Maneuvers", sortOrder: 8, isRequiredByDefault: true },
  { name: "Parallel parking", category: "Range Maneuvers", sortOrder: 9, isRequiredByDefault: true },
  { name: "Right turns", category: "Road Driving", sortOrder: 10, isRequiredByDefault: true },
  { name: "Left turns", category: "Road Driving", sortOrder: 11, isRequiredByDefault: true },
  { name: "Lane changes", category: "Road Driving", sortOrder: 12, isRequiredByDefault: true },
  { name: "Intersections", category: "Road Driving", sortOrder: 13, isRequiredByDefault: true },
  { name: "Railroad crossings", category: "Safety", sortOrder: 14, isRequiredByDefault: true },
  { name: "Highway driving", category: "Road Driving", sortOrder: 15, isRequiredByDefault: true },
  { name: "City driving", category: "Road Driving", sortOrder: 16, isRequiredByDefault: true },
  { name: "Speed management", category: "Safety", sortOrder: 17, isRequiredByDefault: true },
  { name: "Space management", category: "Safety", sortOrder: 18, isRequiredByDefault: true },
  { name: "Mirror usage", category: "Safety", sortOrder: 19, isRequiredByDefault: true },
  { name: "Hazard perception", category: "Safety", sortOrder: 20, isRequiredByDefault: true },
  { name: "Final road test readiness", category: "Test Readiness", sortOrder: 21, isRequiredByDefault: true },
];

export const STUDENT_STATUS_LABELS: Record<string, string> = {
  NEW: "New",
  ACTIVELY_TRAINING: "Actively Training",
  ON_HOLD: "On Hold",
  READY_FOR_TEST: "Ready for Test",
  GRADUATED: "Graduated",
  DROPPED: "Dropped",
};

export const SKILL_STATUS_LABELS: Record<string, string> = {
  NOT_STARTED: "Not Started",
  IN_PROGRESS: "In Progress",
  NEEDS_IMPROVEMENT: "Needs Improvement",
  PASSED: "Passed",
  SIGNED_OFF: "Signed Off",
};

export const SESSION_TYPE_LABELS: Record<string, string> = {
  THEORY: "Theory",
  RANGE: "Range",
  ROAD: "Road",
  OBSERVATION: "Observation",
  SIMULATOR: "Simulator",
  OTHER: "Other",
};

export const ROLE_LABELS: Record<string, string> = {
  PLATFORM_ADMIN: "Platform Admin",
  SCHOOL_OWNER: "School Owner",
  INSTRUCTOR: "Instructor",
  READ_ONLY_STAFF: "Read-only Staff",
};
