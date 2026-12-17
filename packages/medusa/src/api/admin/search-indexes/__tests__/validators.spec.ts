import { AdminReindexSearchIndex } from "../validators"

describe("AdminReindexSearchIndex", () => {
  it.each([
    "2026-01-01T10:00Z",
    "2026-01-01T10:00+02:00",
    "2026-01-01T10:00:00Z",
    "2026-01-01T10:00:00.123+02:00",
  ])("accepts since %s", (since) => {
    expect(AdminReindexSearchIndex.safeParse({ since }).success).toBe(true)
  })

  it.each(["2026-01-01", "2026-01-01T10:00", "garbage", 123])(
    "rejects since %s",
    (since) => {
      expect(AdminReindexSearchIndex.safeParse({ since }).success).toBe(false)
    }
  )
})
