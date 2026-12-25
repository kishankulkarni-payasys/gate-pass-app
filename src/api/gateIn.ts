import apiClient from './client';
import { GateInConfigOut, OcrDocType, OcrResultOut } from '../types/gateIn';

export interface ScannedPhoto {
  uri: string;
  type: string;
  fileName: string;
}

export async function getGateInConfig(): Promise<GateInConfigOut> {
  const { data } = await apiClient.get<GateInConfigOut>('/gate-in/config');
  return data;
}

export async function scanDocument(photo: ScannedPhoto, docType: OcrDocType): Promise<OcrResultOut> {
  const form = new FormData();
  form.append('image', { uri: photo.uri, type: photo.type, name: photo.fileName } as unknown as Blob);
  form.append('doc_type', docType);
  const { data } = await apiClient.post<OcrResultOut>('/gate-in/ocr', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}
