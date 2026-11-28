import type { ReflectionField, ReflectionFields } from "@/types";

/** Pure helpers for reflection text fields (no database access). */
export const REFLECTION_FIELDS: readonly ReflectionField[] = [
  "achievement",
  "failure",
  "disappointment",
  "couldDoBetter",
  "triggers",
  "hurtOthers",
  "lessons",
  "gratitude",
  "stopDoing",
  "startDoing",
  "tomorrowGoal",
];

export function emptyReflectionFields(): ReflectionFields {
  return {
    achievement: "",
    failure: "",
    disappointment: "",
    couldDoBetter: "",
    triggers: "",
    hurtOthers: "",
    lessons: "",
    gratitude: "",
    stopDoing: "",
    startDoing: "",
    tomorrowGoal: "",
  };
}

/** Copies known fields; anything missing or non-string becomes "". */
export function pickReflectionFields(source: Partial<Record<ReflectionField, unknown>>): ReflectionFields {
  const fields = emptyReflectionFields();
  for (const key of REFLECTION_FIELDS) {
    const value = source[key];
    fields[key] = typeof value === "string" ? value : "";
  }
  return fields;
}

/** A reflection with only whitespace counts as not written. */
export function hasReflectionContent(fields: Partial<ReflectionFields> | undefined): boolean {
  return !!fields && REFLECTION_FIELDS.some((key) => (fields[key] ?? "").trim() !== "");
}
