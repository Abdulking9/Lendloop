export const LOAN_STATUSES = [
  "pending",
  "approved",
  "declined",
  "returned",
  "cancelled",
] as const;

export type LoanStatus = (typeof LOAN_STATUSES)[number];

export const AUTOMATION_EVENT_TYPES = [
  "request_created",
  "request_approved",
  "request_declined",
  "request_returned",
  "request_cancelled",
  "overdue_reminder",
  "workflow_error",
] as const;

export type AutomationEventType = (typeof AUTOMATION_EVENT_TYPES)[number];
