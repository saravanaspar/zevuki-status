// A missed report is tolerable. Three missing 30-second reports are not.
export const stale = (updated, now = Date.now()) => {
  const age = now - Date.parse(updated)
  return !Number.isFinite(age) || age < -30_000 || age >= 90_000
}
