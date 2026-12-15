import { z } from "zod";

const time = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm format")
  .or(z.literal(""))
  .optional()
  .transform((v) => (v ? v : null));

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

export const eventInputSchema = z
  .object({
    name: z.string().trim().min(2, "Event name is required").max(150),
    description: optionalText(2000),
    date: z.coerce.date({ error: "A valid date is required" }),
    startTime: time,
    endTime: time,
    location: optionalText(200),
    certificateCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{2,6}$/, "Use 2–6 letters or digits")
      .optional(),
  })
  .refine((v) => !v.startTime || !v.endTime || v.endTime > v.startTime, {
    path: ["endTime"],
    message: "End time must be after start time",
  });

export type EventInput = z.infer<typeof eventInputSchema>;

export function slugify(input: string): string {
  return (
    input
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .toLowerCase()
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "event"
  );
}

/** "Hack Day 2026" → "HD" ; "Hackathon" → "HAC". */
export function deriveCertificateCode(name: string): string {
  const words = name
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !/^\d+$/.test(w));
  if (words.length === 0) return "EVT";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase().padEnd(2, "X");
  return words
    .slice(0, 4)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}
