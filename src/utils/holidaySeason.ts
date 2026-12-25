/** December 1 to January 5, every year; gone on January 6, by the visitor's own date. */
export function isHolidaySeason(now: Date = new Date()): boolean {
  const month = now.getMonth();
  return month === 11 || (month === 0 && now.getDate() <= 5);
}
