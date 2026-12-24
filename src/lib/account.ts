export const ACCOUNT_BLOCKED_MESSAGE = "This account has been deactivated. Contact support.";

/** Accounts without a status are older ones and count as active. */
export function isBlockedAccount(user: { status?: unknown } | null | undefined): boolean {
  return typeof user?.status === "string" && user.status.trim().toLowerCase() === "blocked";
}
