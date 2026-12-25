import apiClient from './client';
import { ErpStatus, GrnLineEdit, GrnOut, GrnStatus, GrnWorkItem } from '../types/grn';

export async function listStoreWork(params?: { status?: GrnStatus; erp_status?: ErpStatus }): Promise<GrnWorkItem[]> {
  const { data } = await apiClient.get<GrnWorkItem[]>('/grn', { params });
  return data;
}

// T5: creates the draft, pre-filled from the challan, quality result and PO snapshot.
export async function startGrn(entryId: number): Promise<GrnOut> {
  const { data } = await apiClient.post<GrnOut>(`/entries/${entryId}/grn`);
  return data;
}

export async function getGrn(entryId: number): Promise<GrnOut> {
  const { data } = await apiClient.get<GrnOut>(`/entries/${entryId}/grn`);
  return data;
}

// Quantities are freely editable while the GRN is a draft (rule B6).
export async function editGrnLines(entryId: number, lines: GrnLineEdit[]): Promise<GrnOut> {
  const { data } = await apiClient.patch<GrnOut>(`/entries/${entryId}/grn/lines`, { lines });
  return data;
}

// T6. The approver must not be one of the weighers on this pass (rule B9, enforced server-side).
export async function approveGrn(entryId: number): Promise<GrnOut> {
  const { data } = await apiClient.post<GrnOut>(`/entries/${entryId}/grn/approve`);
  return data;
}

export async function retryGrnPost(entryId: number): Promise<GrnOut> {
  const { data } = await apiClient.post<GrnOut>(`/entries/${entryId}/grn/retry-post`);
  return data;
}
