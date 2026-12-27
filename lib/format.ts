export function formatRelativeTime(timestamp: number, now = Date.now()): string {
  const deltaMs = Math.max(0, now - timestamp);
  const minutes = Math.round(deltaMs / 60000);
  if (minutes < 1) {
    return "just now";
  }
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return `${hours}h ago`;
  }
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function automationActivityLabel(event: {
  eventType: string;
  status: string;
  message: string;
  updatedAt: number;
}): string {
  const when = formatRelativeTime(event.updatedAt);

  if (event.status === "failed") {
    return `Automation failed ${when}: ${event.message}`;
  }
  if (event.status === "skipped") {
    return `Automation skipped ${when}: ${event.message}`;
  }
  if (event.eventType === "overdue_reminder") {
    return event.status === "sent"
      ? `Overdue reminder sent ${when}`
      : `Overdue reminder ${event.status} ${when}`;
  }
  if (event.status === "sent") {
    return `Notification sent ${when}`;
  }
  if (event.status === "queued") {
    return `Notification queued ${when}`;
  }
  return `${event.message} (${when})`;
}
