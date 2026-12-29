export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 50;
const MAX_PAGE = 10_000;

export type Pagination = { page: number; pageSize: number; skip: number; limit: number };
export type PageMeta = { total: number; page: number; pageSize: number; totalPages: number; hasNext: boolean; hasPrev: boolean };

function toInt(value: unknown): number | undefined {
  const n = typeof value === "string" || typeof value === "number" ? Number(value) : NaN;
  return Number.isFinite(n) ? Math.floor(n) : undefined;
}

/** Safe parsing of untrusted `?page=` and `?pageSize=` values. */
export function parsePagination(
  input: { page?: unknown; pageSize?: unknown },
  options: { defaultPageSize?: number; maxPageSize?: number } = {},
): Pagination {
  const { defaultPageSize = DEFAULT_PAGE_SIZE, maxPageSize = MAX_PAGE_SIZE } = options;
  const page = Math.min(Math.max(toInt(input.page) ?? 1, 1), MAX_PAGE);
  const pageSize = Math.min(Math.max(toInt(input.pageSize) ?? defaultPageSize, 1), maxPageSize);
  return { page, pageSize, skip: (page - 1) * pageSize, limit: pageSize };
}

export function buildPageMeta(total: number, page: number, pageSize: number): PageMeta {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return { total, page, pageSize, totalPages, hasNext: page < totalPages, hasPrev: page > 1 };
}
