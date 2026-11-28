const tableId = (page: number, fetch: number, index: number): number => (page - 1) * fetch + index + 1;
const slugString = (slug: string | string[] | undefined): string => Array.isArray(slug) ? "" : slug ?? "";

export const get = { tableId, slugString };
