export const TOOL_CATEGORIES = [
  "Power Tools",
  "Garden",
  "Kitchen",
  "Camping",
  "Hand Tools",
  "Automotive",
  "Other",
] as const;

export const TOOL_CONDITIONS = ["New", "Like New", "Good", "Fair"] as const;

export type ToolCategory = (typeof TOOL_CATEGORIES)[number];
export type ToolCondition = (typeof TOOL_CONDITIONS)[number];

export type PublicToolSource = {
  name: string;
  category: string;
  ownerId?: string;
  ownerName?: string;
  ownerEmail?: string;
  description?: string;
  condition?: string;
  tokenIdentifier?: string;
  clerkId?: string;
};

export type PublicToolProjection = {
  name: string;
  category: string;
};

/**
 * Public callers may only see name and category. Owner identifiers, contact
 * details, and listing metadata stay on the server.
 */
export function toPublicToolProjection(
  tool: PublicToolSource,
): PublicToolProjection {
  return {
    name: tool.name,
    category: tool.category,
  };
}

export function isToolCategory(value: string): value is ToolCategory {
  return (TOOL_CATEGORIES as readonly string[]).includes(value);
}

export function isToolCondition(value: string): value is ToolCondition {
  return (TOOL_CONDITIONS as readonly string[]).includes(value);
}
