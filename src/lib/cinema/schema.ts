import Ajv from "ajv";
import type { CinemaTemplate } from "./types";

const templateSchema = {
  type: "object",
  additionalProperties: false,
  required: ["version", "id", "name", "category", "description", "ratio", "scenes"],
  properties: {
    version: { const: 1 },
    id: { type: "string", minLength: 1, maxLength: 120 },
    name: { type: "string", minLength: 1, maxLength: 200 },
    category: { type: "string", minLength: 1, maxLength: 200 },
    description: { type: "string", maxLength: 1000 },
    ratio: { enum: ["16:9", "9:16", "1:1", "4:5"] },
    scenes: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["duration", "headline", "caption", "background", "accent", "effect"],
        properties: {
          duration: { type: "number", minimum: 0.5 },
          headline: { type: "string", maxLength: 500 },
          caption: { type: "string", maxLength: 500 },
          background: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
          accent: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
          effect: { enum: ["zoom-in", "pan-left", "pan-right", "none"] },
          transition: { enum: ["crossfade", "cut", "wipe-left", "wipe-right"] },
          transitionDuration: { type: "number", minimum: 0 },
        },
      },
    },
  },
} as const;

const validate = new Ajv({ allErrors: true }).compile<CinemaTemplate>(templateSchema);

export function parseCinemaTemplate(input: unknown): CinemaTemplate {
  if (!validate(input)) {
    const details = validate.errors?.map((error) => `${error.instancePath || "/"} ${error.message}`).join("; ");
    throw new Error(`قالب غير صالح${details ? `: ${details}` : ""}`);
  }
  return input;
}
