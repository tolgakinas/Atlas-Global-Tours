/** December 1 to January 6, every year, by the visitor's own date. */
export function isHolidaySeason(now: Date = new Date()): boolean {
  const month = now.getMonth();
  return month === 11 || (month === 0 && now.getDate() <= 6);
}
