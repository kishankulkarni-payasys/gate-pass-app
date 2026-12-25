import apiClient from './client';
import { ExitRequest, PassDetailOut, PassState, PassType, VehicleEntryCreate, VehicleEntryOut } from '../types/entries';

export interface CapturedPhoto {
  uri: string;
  type: string;
  fileName: string;
}

export async function createEntry(payload: VehicleEntryCreate): Promise<VehicleEntryOut> {
  const { data } = await apiClient.post<VehicleEntryOut>('/entries', payload);
  return data;
}

export async function listEntries(params?: {
  pass_type?: PassType;
  state?: PassState[];
  vehicle_number?: string;
  weighed?: boolean;
}): Promise<VehicleEntryOut[]> {
  const { data } = await apiClient.get<VehicleEntryOut[]>('/entries', { params });
  return data;
}

export async function getEntry(entryId: number): Promise<PassDetailOut> {
  const { data } = await apiClient.get<PassDetailOut>(`/entries/${entryId}`);
  return data;
}

export async function exitEntry(entryId: number, payload?: ExitRequest): Promise<VehicleEntryOut> {
  const { data } = await apiClient.patch<VehicleEntryOut>(`/entries/${entryId}/exit`, payload ?? {});
  return data;
}

// Ties a weighbridge photo to the weighment row it documents (app/routers/entries.py::upload_photos).
export async function uploadWeighFramePhoto(entryId: number, photo: CapturedPhoto, weighmentId: number): Promise<void> {
  const form = new FormData();
  form.append('files', { uri: photo.uri, type: photo.type, name: photo.fileName } as unknown as Blob);
  form.append('kind', 'weigh_frame');
  form.append('weighment_id', String(weighmentId));
  await apiClient.post(`/entries/${entryId}/photos`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}
