import fs from "fs";
import path from "path";
import type { CredentialType } from "@/generated/prisma/client";

const DOCS_ROOT = path.join(process.cwd(), "docs");

export type ParsedLesson = {
  code: string;
  title: string;
  description: string;
  objectives: string[];
  keyConcepts: string[];
  estimatedMinutes: number;
  federalUnits: string[];
  includeIn: { classA: boolean; classB: boolean; upgrade: boolean };
};

export type ParsedModule = {
  moduleNum: number;
  code: string;
  title: string;
  description: string;
  federalUnits: string[];
  lessons: ParsedLesson[];
};

const MODULE_FILES = [
  "module_01_basic_operation.md",
  "module_02_safe_operating_procedures.md",
  "module_03_advanced_operating_practices.md",
  "module_04_vehicle_systems.md",
  "module_05_non_driving_activities.md",
  "module_06_cargo.md",
  "module_07_hours_of_service.md",
  "module_08_inspection_and_maintenance.md",
  "module_09_hazmat.md",
  "module_10_passenger_transport.md",
  "module_11_school_bus_operations.md",
];

const CONTENT_FILES: Record<number, string> = {
  1: "module_01_basic_operation_content.md",
  2: "module_02_safe_operating_procedures_content.md",
  3: "module_03_advanced_operating_practices_content.md",
  4: "module_04_vehicle_systems_content.md",
  5: "module_05_non_driving_activities_content.md",
  6: "module_06_cargo_content.md",
  7: "module_07_hours_of_service_content.md",
  8: "module_08_inspection_and_maintenance_content.md",
  9: "module_09_hazmat_content.md",
  10: "module_10_passenger_transport_content.md",
  11: "module_11_school_bus_operations_content.md",
};

function parseIncludeIn(text: string, code: string) {
  const rowLine = text.match(
    new RegExp(`\\|\\s*${code.replace(".", "\\.")}\\s*\\|[^\\n]+`),
  );
  if (!rowLine) {
    return { classA: true, classB: true, upgrade: true };
  }

  const cols = rowLine[0].split("|").map((s) => s.trim()).filter(Boolean);
  // # | Lesson | Source | Class A | Class B | Upgrade
  if (cols.length >= 6 && /^\d+\.\d+$/.test(cols[0])) {
    return {
      classA: cols[3]?.includes("✓") ?? false,
      classB: cols[4]?.includes("✓") ?? false,
      upgrade: cols[5]?.includes("✓") ?? false,
    };
  }

  return { classA: true, classB: true, upgrade: true };
}

function parseFromBlueprintHeaders(text: string, blueprintSection: string): ParsedLesson[] {
  const lessons: ParsedLesson[] = [];
  const lessonBlocks = blueprintSection.split(/### Lesson /).slice(1);

  for (const block of lessonBlocks) {
    const codeMatch = block.match(/^(\d+\.\d+)\s*[—–-]\s*([^\n*]+)/);
    if (!codeMatch) continue;
    const code = codeMatch[1];
    const lessonTitle = codeMatch[2].trim();

    const desc = block.match(/- \*\*Description:\*\*\s*([^\n]+)/)?.[1]?.trim() ?? "";
    const objBlock = block.match(/- \*\*Learning objectives:\*\*\s*([^\n]+)/)?.[1] ?? "";
    const conceptsBlock = block.match(/- \*\*Key concepts:\*\*\s*([^\n]+)/)?.[1] ?? "";
    const timeMatch = block.match(/- \*\*Estimated time:\*\*\s*(\d+)/);
    const estimatedMinutes = timeMatch ? parseInt(timeMatch[1], 10) : 45;

    const federalUnits =
      text
        .match(new RegExp(`\\|\\s*${code.replace(".", "\\.")}\\s*\\|[^|]+\\|([^|]+)\\|`))?.[1]
        ?.split("/")
        .map((s) => s.trim())
        .filter(Boolean) ?? [];

    lessons.push({
      code,
      title: lessonTitle,
      description: desc,
      objectives: objBlock ? [objBlock] : [],
      keyConcepts: conceptsBlock ? conceptsBlock.split(";").map((s) => s.trim()) : [],
      estimatedMinutes,
      federalUnits,
      includeIn: parseIncludeIn(text, code),
    });
  }

  return lessons;
}

function parseFromCondensedBlueprints(blueprintSection: string): ParsedLesson[] {
  const lessons: ParsedLesson[] = [];
  const items = blueprintSection.match(/- \*\*(\d+\.\d+)\s+([^*]+)\*\*[^*\n]*/g) ?? [];

  for (const item of items) {
    const m = item.match(/- \*\*(\d+\.\d+)\s+([^*]+)\*\*/);
    if (!m) continue;
    const code = m[1];
    const title = m[2].trim();
    const timeMatch = item.match(/\*Time:\*\s*(\d+)/);
    const descMatch = item.match(/\*\*[^*]+\*\*\s*[—–-]\s*([^.*]+?)(?:\.\s*\*|$)/);

    lessons.push({
      code,
      title,
      description: descMatch?.[1]?.trim() ?? "",
      objectives: [],
      keyConcepts: [],
      estimatedMinutes: timeMatch ? parseInt(timeMatch[1], 10) : 45,
      federalUnits: [],
      includeIn: { classA: true, classB: true, upgrade: true },
    });
  }

  return lessons;
}

function parseFromHierarchyTable(text: string): ParsedLesson[] {
  const section =
    text.split("## Lesson hierarchy")[1]?.split(/## Recommended|## Lesson blueprints/)[0] ?? "";
  const lessons: ParsedLesson[] = [];
  const rowPattern = /^\|\s*(\d+\.\d+)\s*\|\s*([^|]+?)\s*\|/gm;
  let match: RegExpExecArray | null;

  while ((match = rowPattern.exec(section)) !== null) {
    const code = match[1];
    const title = match[2].trim();
    if (title === "Lesson" || title.startsWith("---")) continue;

    const federalMatch = text.match(
      new RegExp(`\\|\\s*${code.replace(".", "\\.")}\\s*\\|[^|]+\\|\\s*([^|]+?)\\s*\\|`),
    );
    const federalUnits = federalMatch?.[1]
      ?.split("/")
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith(":")) ?? [];

    lessons.push({
      code,
      title,
      description: "",
      objectives: [],
      keyConcepts: [],
      estimatedMinutes: 45,
      federalUnits,
      includeIn: parseIncludeIn(text, code),
    });
  }

  return lessons;
}

export function parseModuleFile(fileName: string): ParsedModule {
  const filePath = path.join(DOCS_ROOT, "curriculum", fileName);
  const text = fs.readFileSync(filePath, "utf-8");
  const moduleNum = parseInt(fileName.match(/module_(\d+)/)?.[1] ?? "0", 10);
  const titleMatch = text.match(/^#\s*Module\s*\d+\s*[—–-]\s*(.+)$/m);
  const title = titleMatch?.[1]?.trim() ?? `Module ${moduleNum}`;

  const descMatch = text.match(/## Description\s*\n([\s\S]*?)(?=\n## )/);
  const description = descMatch?.[1]?.trim() ?? "";

  const blueprintSection =
    text.split("## Lesson blueprints")[1]?.split("## Student outcomes")[0] ?? "";

  let lessons = parseFromBlueprintHeaders(text, blueprintSection);
  if (lessons.length === 0) {
    lessons = parseFromCondensedBlueprints(blueprintSection);
  }
  if (lessons.length === 0) {
    lessons = parseFromHierarchyTable(text);
  }

  return {
    moduleNum,
    code: `M${String(moduleNum).padStart(2, "0")}`,
    title,
    description,
    federalUnits: [],
    lessons,
  };
}

export function extractLessonContent(moduleNum: number, lessonCode: string): string {
  const contentFile = CONTENT_FILES[moduleNum];
  if (!contentFile) return "";
  const text = fs.readFileSync(path.join(DOCS_ROOT, "content", contentFile), "utf-8");
  const parts = text.split(/^## Lesson /m);
  for (const part of parts.slice(1)) {
    if (
      part.startsWith(`${lessonCode} `) ||
      part.startsWith(`${lessonCode}—`) ||
      part.startsWith(`${lessonCode}-`)
    ) {
      const end = part.indexOf("\n---\n");
      const body = end >= 0 ? part.slice(0, end) : part;
      const headerEnd = body.indexOf("\n");
      return body.slice(headerEnd + 1).trim();
    }
  }
  return "";
}

export function loadAllModules(): ParsedModule[] {
  return MODULE_FILES.map(parseModuleFile);
}

export type CourseBlueprint = {
  credentialType: CredentialType;
  title: string;
  description: string;
  moduleNums: number[];
  lessonFilter?: (moduleNum: number, lesson: ParsedLesson) => boolean;
};

export const COURSE_BLUEPRINTS: CourseBlueprint[] = [
  {
    credentialType: "class_a",
    title: "Class A CDL — Theory",
    description: "Full base theory for Class A CDL (Modules 01–08, including coupling).",
    moduleNums: [1, 2, 3, 4, 5, 6, 7, 8],
    lessonFilter: (_m, l) => l.includeIn.classA,
  },
  {
    credentialType: "class_b",
    title: "Class B CDL — Theory",
    description: "Full base theory for Class B CDL (Modules 01–08; coupling lesson 1.6 omitted).",
    moduleNums: [1, 2, 3, 4, 5, 6, 7, 8],
    lessonFilter: (moduleNum, l) => {
      if (moduleNum === 1 && l.code === "1.6") return false;
      return l.includeIn.classB;
    },
  },
  {
    credentialType: "class_a_upgrade",
    title: "Class A Upgrade — Theory",
    description: "Reduced theory set for Class B holders upgrading to Class A.",
    moduleNums: [1, 2, 3, 4, 5, 7, 8],
    lessonFilter: (moduleNum, l) => {
      if (moduleNum === 5) return l.code === "5.2";
      return l.includeIn.upgrade;
    },
  },
  {
    credentialType: "passenger",
    title: "Passenger (P) Endorsement — Theory",
    description: "Passenger endorsement theory (Module 10).",
    moduleNums: [10],
  },
  {
    credentialType: "school_bus",
    title: "School Bus (S) Endorsement — Theory",
    description: "School Bus and Passenger theory (Modules 11 + 10).",
    moduleNums: [11, 10],
  },
  {
    credentialType: "hazmat",
    title: "HazMat (H) Endorsement — Theory",
    description: "Hazardous Materials endorsement theory (Module 09).",
    moduleNums: [9],
  },
];

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
