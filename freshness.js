export const stale = (updated, now = Date.now()) => {
  const age = now - Date.parse(updated)
  return !Number.isFinite(age) || age < -300000 || age >= 45 * 60000
}
