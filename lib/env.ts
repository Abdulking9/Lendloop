export function getClerkPublishableKey(): string | undefined {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  if (!key || key.includes("placeholder") || key.includes("YOUR_")) {
    return undefined;
  }
  return key;
}

export function getConvexUrl(): string | undefined {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url || url.includes("placeholder") || url.includes("YOUR_")) {
    return undefined;
  }
  return url;
}

export function isAuthConfigured(): boolean {
  return Boolean(getClerkPublishableKey() && getConvexUrl());
}

export function missingSetupKeys(): string[] {
  const missing: string[] = [];
  if (!getClerkPublishableKey()) {
    missing.push("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY");
  }
  if (!process.env.CLERK_SECRET_KEY) {
    missing.push("CLERK_SECRET_KEY");
  }
  if (!getConvexUrl()) {
    missing.push("NEXT_PUBLIC_CONVEX_URL");
  }
  return missing;
}
