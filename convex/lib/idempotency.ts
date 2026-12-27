export function notificationIdempotencyKey(
  loanId: string,
  status: string,
  revision: string | number,
): string {
  return `notify:${loanId}:${status}:${revision}`;
}

export function overdueIdempotencyKey(loanId: string, date: string): string {
  return `overdue:${loanId}:${date}`;
}

export function isDuplicateIdempotencyKey(
  existingKeys: Iterable<string>,
  candidate: string,
): boolean {
  for (const key of existingKeys) {
    if (key === candidate) {
      return true;
    }
  }
  return false;
}
