// Edits can precede publication. A translation also shares content (e.g.
// images and mission timelines) with the base page.
export function contentDate(...dates: (string | null | undefined)[]): string | undefined {
  let latest = -Infinity
  for (const date of dates) {
    if (!date) continue
    const time = Date.parse(date)
    if (time > latest) latest = time
  }
  return Number.isFinite(latest) ? new Date(latest).toISOString() : undefined
}
