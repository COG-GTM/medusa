import { z } from "@medusajs/framework/zod"

const ISO_DATETIME = z.iso.datetime({ offset: true })
const ISO_DATETIME_MINUTES = z.iso.datetime({ offset: true, precision: -1 })

export type AdminReindexSearchIndexType = z.infer<
  typeof AdminReindexSearchIndex
>
export const AdminReindexSearchIndex = z
  .object({
    // `offset: true` so a client that sends its own zone ("+02:00") is accepted
    // rather than being forced to convert to UTC first.
    // Also accept timestamps without seconds ("10:00Z"), which zod 4.6 rejects.
    since: z
      .string()
      .refine(
        (value) =>
          ISO_DATETIME.safeParse(value).success ||
          ISO_DATETIME_MINUTES.safeParse(value).success,
        { message: "Invalid ISO datetime" }
      )
      .optional(),
    filters: z.record(z.string(), z.unknown()).optional(),
    strategy: z.enum(["swap", "in_place"]).optional(),
  })
  .strict()
