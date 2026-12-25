import apiClient from './client';
import {
  AssetCreateRequest,
  AssetRegisterOut,
  DispositionResolveOut,
  ItemType,
  MovementDraftRequest,
  MovementOut,
  MovementStatus,
  ReturnableOpenRequest,
  ReturnableRegisterOut,
  SourceDocType,
} from '../types/gatepass';

export async function getDisposition(itemType: ItemType, sourceDocType?: SourceDocType): Promise<DispositionResolveOut> {
  const { data } = await apiClient.get<DispositionResolveOut>('/gatepass/disposition', {
    params: { item_type: itemType, source_doc_type: sourceDocType },
  });
  return data;
}

export async function listMovements(status?: MovementStatus): Promise<MovementOut[]> {
  const { data } = await apiClient.get<MovementOut[]>('/gatepass/movements', {
    params: status ? { status } : undefined,
  });
  return data;
}

export async function draftMovement(payload: MovementDraftRequest): Promise<MovementOut> {
  const { data } = await apiClient.post<MovementOut>('/gatepass/movements', payload);
  return data;
}

export async function approveMovement(movementId: number): Promise<MovementOut> {
  const { data } = await apiClient.post<MovementOut>(`/gatepass/movements/${movementId}/approve`);
  return data;
}

export async function listAssetRegister(): Promise<AssetRegisterOut[]> {
  const { data } = await apiClient.get<AssetRegisterOut[]>('/gatepass/registers/assets');
  return data;
}

export async function listReturnableRegister(): Promise<ReturnableRegisterOut[]> {
  const { data } = await apiClient.get<ReturnableRegisterOut[]>('/gatepass/registers/returnables');
  return data;
}

export async function createAsset(payload: AssetCreateRequest): Promise<AssetRegisterOut> {
  const { data } = await apiClient.post<AssetRegisterOut>('/gatepass/registers/assets', payload);
  return data;
}

export async function openReturnable(payload: ReturnableOpenRequest): Promise<ReturnableRegisterOut> {
  const { data } = await apiClient.post<ReturnableRegisterOut>('/gatepass/registers/returnables', payload);
  return data;
}
