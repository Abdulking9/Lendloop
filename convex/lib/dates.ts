export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function isValidDateRange(startDate: string, endDate: string): boolean {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
    return false;
  }
  return endDate >= startDate;
}

export function rangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  return startA <= endB && startB <= endA;
}

export function todayUtc(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function assertValidDateRange(startDate: string, endDate: string): void {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
    throw new Error("Dates must use YYYY-MM-DD format");
  }
  if (endDate < startDate) {
    throw new Error("endDate must be on or after startDate");
  }
}

export function hasApprovedOverlap(
  requestedStart: string,
  requestedEnd: string,
  approvedLoans: Array<{ startDate: string; endDate: string; status: string }>,
): boolean {
  return approvedLoans.some(
    (loan) =>
      loan.status === "approved" &&
      rangesOverlap(
        requestedStart,
        requestedEnd,
        loan.startDate,
        loan.endDate,
      ),
  );
}
