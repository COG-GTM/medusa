import { z } from "@medusajs/framework/zod"

export type AdminReindexSearchIndexType = z.infer<
  typeof AdminReindexSearchIndex
>
export const AdminReindexSearchIndex = z
  .object({
    // `offset: true` so a client that sends its own zone ("+02:00") is accepted
    // rather than being forced to convert to UTC first.
    // `precision: -1` keeps accepting timestamps without seconds ("10:00Z").
    since: z
      .union(
        [
          z.iso.datetime({ offset: true }),
          z.iso.datetime({ offset: true, precision: -1 }),
        ],
        { error: "Invalid ISO datetime" }
      )
      .optional(),
    filters: z.record(z.string(), z.unknown()).optional(),
    strategy: z.enum(["swap", "in_place"]).optional(),
  })
  .strict()
