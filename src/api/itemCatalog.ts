import apiClient from './client';
import { ItemGroupOut, ItemOut } from '../types/itemCatalog';

// The one fixed ERP item type's groups (see Backend/app/routers/item_groups.py).
export async function listItemGroups(): Promise<ItemGroupOut[]> {
  const { data } = await apiClient.get<ItemGroupOut[]>('/item-groups');
  return data;
}

// Material.Item rows for one item group (see Backend/app/routers/items.py).
export async function listItems(itemGroupId: number): Promise<ItemOut[]> {
  const { data } = await apiClient.get<ItemOut[]>(`/items/${itemGroupId}`);
  return data;
}
