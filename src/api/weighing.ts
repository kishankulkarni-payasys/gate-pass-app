import apiClient from './client';
import { IndicatorReading, Weighment, WeighmentCreateRequest } from '../types/weighing';

export async function readIndicator(): Promise<IndicatorReading> {
  const { data } = await apiClient.get<IndicatorReading>('/weighbridge/reading');
  return data;
}

export async function createWeighment(entryId: number, payload: WeighmentCreateRequest): Promise<Weighment> {
  const { data } = await apiClient.post<Weighment>(`/entries/${entryId}/weighments`, payload);
  return data;
}
