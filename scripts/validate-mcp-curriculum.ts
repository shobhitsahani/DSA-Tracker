import { dsaCurriculum, dsaProblemById } from "@/content/dsa";

interface ValidationIssue {
  phaseOrder: number;
  lessonId: string;
  field: "variants" | "practiceBridge";
  message: string;
}

const strict = process.argv.includes("--strict");
const issues: ValidationIssue[] = [];

for (const phase of dsaCurriculum.phases) {
  const { lesson } = phase;
  const phaseProblemSet = new Set(phase.problemIds);

  for (const variant of lesson.sections.variants) {
    if (variant.exampleProblemId !== null) {
      const problem = dsaProblemById.get(variant.exampleProblemId);
      if (!problem) {
        issues.push({
          phaseOrder: phase.order,
          lessonId: lesson.id,
          field: "variants",
          message: `Variant "${variant.name}" references unknown exampleProblemId ${variant.exampleProblemId}.`,
        });
      } else if (phase.order > 0 && !phaseProblemSet.has(variant.exampleProblemId)) {
        issues.push({
          phaseOrder: phase.order,
          lessonId: lesson.id,
          field: "variants",
          message: `Variant "${variant.name}" references problem #${variant.exampleProblemId} (${problem.title}), which is in phase ${problem.phaseOrder} rather than phase ${phase.order}.`,
        });
      }
    }
  }

  // Check explicit problem ID references in practiceBridge (e.g. "#12", "Problem 12").
  const bridge = lesson.sections.practiceBridge;
  const idRefs = new Set<number>();
  for (const match of bridge.matchAll(/(?:#|\bproblem\s+)(\d{1,3})\b/gi)) {
    const id = Number(match[1]);
    if (Number.isInteger(id)) {
      idRefs.add(id);
    }
  }

  for (const id of idRefs) {
    const problem = dsaProblemById.get(id);
    if (!problem) {
      issues.push({
        phaseOrder: phase.order,
        lessonId: lesson.id,
        field: "practiceBridge",
        message: `practiceBridge references unknown problem #${id}.`,
      });
    } else if (phase.order > 0 && !phaseProblemSet.has(id)) {
      issues.push({
        phaseOrder: phase.order,
        lessonId: lesson.id,
        field: "practiceBridge",
        message: `practiceBridge references problem #${id} (${problem.title}) from phase ${problem.phaseOrder} instead of phase ${phase.order}.`,
      });
    }
  }
}

console.log(
  `Validated ${dsaCurriculum.phases.length} phases and ${dsaCurriculum.problems.length} problems.`,
);

if (issues.length === 0) {
  console.log("All lesson variants and practiceBridge references are valid.");
  process.exit(0);
}

console.warn(`Found ${issues.length} curriculum reference issue(s):`);
for (const issue of issues) {
  console.warn(
    `  [Phase ${issue.phaseOrder} / ${issue.lessonId}] (${issue.field}) ${issue.message}`,
  );
}

if (strict) {
  process.exit(1);
}
