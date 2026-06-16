export type AdminStatusBannerVariant = "success" | "error" | "warning" | "info";

export function adminStatusBannerClassName(
  variant: AdminStatusBannerVariant,
  options?: { inline?: boolean },
): string {
  const classes = [`admin-status-banner`, `admin-status-banner--${variant}`];
  if (options?.inline) {
    classes.push("admin-status-banner--inline");
  }
  return classes.join(" ");
}

export function resolveOutcomeBannerVariant(
  succeededCount: number,
  failedCount: number,
): AdminStatusBannerVariant {
  if (failedCount === 0) {
    return "success";
  }

  if (succeededCount === 0) {
    return "error";
  }

  return "warning";
}
