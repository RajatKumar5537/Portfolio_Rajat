export const ADMIN_EMAILS: string[] = [
  "kumarrajatpradhan5537@gmail.com",
  "kumarrajatpradhan5364@gmail.com",
];

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}
