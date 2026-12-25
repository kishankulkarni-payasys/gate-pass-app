/** Mirrors Backend/app/routers/movements.py's request/response models. */

export type MovementSubjectType = 'asset' | 'returnable';
export type MovementDisposition = 'transferable' | 'returnable';
export type MovementIntent = 'give' | 'lend';
export type MovementEffect = 'PUR' | 'TRN' | 'ISS' | 'RET' | 'REL';
export type MovementStatus = 'DRAFT' | 'OUT_APPROVED' | 'IN_TRANSIT' | 'CLOSED';

/** Mirrors app/disposition_router.py's item-type classification (capitalized -> always
 * transferable; consumable -> returnable only when moving on an issue/transfer doc, never a PO). */
export type ItemType = 'capitalized' | 'consumable';
export type SourceDocType = 'po' | 'issue_stn' | 'transfer_doc';

export interface DispositionResolveOut {
  flow_type: MovementDisposition | null;
  disposition: MovementDisposition | null;
  needs_confirm: boolean;
}

export const MOVEMENT_EFFECTS: MovementEffect[] = ['PUR', 'TRN', 'ISS', 'RET', 'REL'];

export interface MovementOut {
  id: number;
  transfer_doc_no: string;
  subject_type: MovementSubjectType;
  subject_ref: string;
  item: string;
  disposition: MovementDisposition;
  intent: MovementIntent | null;
  effect: MovementEffect | null;
  qty: number;
  source_node_project_id: number | null;
  dest_node_project_id: number;
  due_date: string | null;
  status: MovementStatus;
  drafted_by_id: number;
  approved_by_id: number | null;
  received_by_id: number | null;
  dispatched_at: string | null;
  received_at: string | null;
}

export interface MovementDraftRequest {
  subject_type: MovementSubjectType;
  subject_ref: string;
  item: string;
  quantity: number;
  disposition: MovementDisposition;
  intent?: MovementIntent | null;
  source_project_id: number;
  dest_project_id: number;
  due_date?: string | null;
  item_group_id?: number | null;
}

export type AssetStatus = 'HELD' | 'IN_TRANSIT';
export type ReturnableStatus = 'OPEN' | 'CLOSED';

export interface AssetRegisterOut {
  id: number;
  code: string;
  item: string;
  owner_project_id: number;
  current_project_id: number;
  status: AssetStatus;
  on_loan_to_project_id: number | null;
  due_date: string | null;
}

export interface AssetCreateRequest {
  item: string;
  owner_project_id: number;
  due_date?: string | null;
}

export interface ReturnableHoldingOut {
  node_project_id: number;
  qty_held: number;
}

export interface ReturnableRegisterOut {
  id: number;
  code: string;
  item: string;
  owner_project_id: number;
  issued_qty: number;
  returned_qty: number;
  outstanding_qty: number;
  status: ReturnableStatus;
  due_date: string | null;
  holdings: ReturnableHoldingOut[];
}

export interface ReturnableOpenRequest {
  item: string;
  owner_project_id: number;
  issued_qty: number;
  due_date?: string | null;
  item_group_id?: number | null;
}
