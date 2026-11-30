/**
 * Shared utilities for user-related display logic.
 */

/** Returns the two-letter initials for a user's first and last name. */
export function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}
