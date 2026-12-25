export interface ItemGroupOut {
  id: number;
  description: string;
}

// Material.Item's columns vary by ERP deployment (see Backend/app/schemas.py's ItemOut), so only
// `id` is guaranteed; everything else comes through as whatever the ERP returns, snake_cased.
export interface ItemOut {
  id: number;
  description?: string;
  [key: string]: unknown;
}

// Best-effort label for an ItemOut row: prefer its description, fall back to a readable id.
export function itemLabel(item: ItemOut): string {
  if (typeof item.description === 'string' && item.description.trim()) return item.description;
  const code = item.code ?? item.item_code;
  if (typeof code === 'string' && code.trim()) return code;
  return `Item #${item.id}`;
}
