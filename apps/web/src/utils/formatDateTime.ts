export function formatDateTime(value: string | null): string {
  if (value === null || value.length === 0) {
    return "—";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString();
}
