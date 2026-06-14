import type { BulkImportCompanyRow } from "../types/company-bulk-import.js";

export type ParseCompanyBulkImportSuccess = {
  ok: true;
  rows: BulkImportCompanyRow[];
};

export type ParseCompanyBulkImportFailure = {
  ok: false;
  error: string;
  lineNumber?: number;
};

export type ParseCompanyBulkImportResult =
  | ParseCompanyBulkImportSuccess
  | ParseCompanyBulkImportFailure;

const HEADER_FIRST_COLUMN = "name";

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];

    if (char === '"') {
      if (inQuotes && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "," && !inQuotes) {
      fields.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  fields.push(current.trim());
  return fields;
}

function isHeaderRow(fields: string[]): boolean {
  return fields[0]?.trim().toLowerCase() === HEADER_FIRST_COLUMN;
}

function optionalField(value: string | undefined): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function rowFromFields(fields: string[], lineNumber: number): ParseCompanyBulkImportResult {
  const name = fields[0]?.trim() ?? "";

  if (name.length === 0) {
    return {
      ok: false,
      error: "Each row must include a non-empty company name",
      lineNumber,
    };
  }

  const row: BulkImportCompanyRow = { name };

  const websiteUrl = optionalField(fields[1]);
  if (websiteUrl !== undefined) {
    row.websiteUrl = websiteUrl;
  }

  const careersUrl = optionalField(fields[2]);
  if (careersUrl !== undefined) {
    row.careersUrl = careersUrl;
  }

  return { ok: true, rows: [row] };
}

export function parseCompanyBulkImportText(text: string): ParseCompanyBulkImportResult {
  const lines = text.split(/\r?\n/);
  const rows: BulkImportCompanyRow[] = [];
  let skippedHeader = false;

  for (let index = 0; index < lines.length; index += 1) {
    const lineNumber = index + 1;
    const line = lines[index]?.trim() ?? "";

    if (line.length === 0) {
      continue;
    }

    const fields = parseCsvLine(line);

    if (!skippedHeader && isHeaderRow(fields)) {
      skippedHeader = true;
      continue;
    }

    const parsed = rowFromFields(fields, lineNumber);
    if (!parsed.ok) {
      return parsed;
    }

    rows.push(...parsed.rows);
  }

  if (rows.length === 0) {
    return {
      ok: false,
      error: "Paste at least one company row to import",
    };
  }

  return { ok: true, rows };
}
