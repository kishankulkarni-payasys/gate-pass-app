export type PassType = 'inward' | 'general';
export type PassState =
  | 'GATE_IN'
  | 'ON_SITE'
  | 'QUALITY_PENDING'
  | 'QUALITY_RESOLVED'
  | 'GRN_DRAFT'
  | 'GRN_APPROVED'
  | 'GATE_OUT'
  | 'CANCELLED';

/** The GatePass v3 classification a general pass carries once it is linked to a
 * gatepass__movements row (see Backend/app/pass_creation.py::_link_movement). Null on every
 * inward pass and on a general pass that isn't carrying a Flow 2/3 transfer. */
export interface MovementClassification {
  flow_type: 'transferable' | 'returnable' | null;
  disposition: string | null;
  source_doc_type: string | null;
  source_node_project_id: number | null;
  dest_node_project_id: number | null;
  leg: 'out' | 'in' | null;
  movement_effect: 'PUR' | 'TRN' | 'ISS' | 'RET' | 'REL' | null;
}

export interface ChallanLineIn {
  material: string;
  quantity: number;
  uom: string;
}

export interface GeneralMaterialLineIn {
  item_group_id: number | null;
  description: string;
  quantity: number;
}

export interface VehicleEntryCreate {
  vehicle_number: string;
  project_id: number;
  // Required for an inward pass (weighbridge credential); a general pass never weighs and may
  // omit it (see Backend/app/pass_creation.py::_resolve_project_directly).
  machine_key?: string | null;
  driver_name: string;
  driver_phone?: string | null;
  pass_type: PassType;
  po_number?: string | null;
  challan_number?: string | null;
  challan_lines?: ChallanLineIn[];
  material_lines?: GeneralMaterialLineIn[];
  material_description?: string | null;
  material_quantity?: number | null;
  material_unit?: string | null;
  purpose?: string | null;
  /** General pass only - links the pass to an OUT_APPROVED/IN_TRANSIT movement (422 on inward). */
  transfer_doc_no?: string | null;
}

export interface VehicleEntryOut extends MovementClassification {
  id: number;
  vehicle_number: string;
  project_id: number | null;
  project_name: string | null;
  driver_name: string;
  driver_phone: string | null;
  material_description: string | null;
  pass_type: PassType;
  pass_state: PassState;
  display_state: string | null;
  entry_time: string;
  exit_time: string | null;
  created_at: string;
  gross_weight: number | null;
  current_gross_kg: number | null;
  current_tare_kg: number | null;
  net_kg: number | null;
  po_number: string | null;
  challan_number: string | null;
  dwell_minutes: number | null;
}

export interface ExitRequest {
  rejected_material_on_vehicle?: boolean;
}

export interface ChallanLineOut {
  id: number;
  line_no: number;
  material: string;
  quantity: number;
  uom: string;
  ocr_confidence: number | null;
}

export interface GeneralMaterialLineOut {
  id: number;
  line_no: number;
  item_group_id: number | null;
  description: string;
  quantity: number;
}

export interface WeighmentOut {
  id: number;
  kind: string;
  weight: number;
  unit: string;
  source: string;
  indicator_frame_ref: string | null;
  stable: boolean | null;
  manual_reason: string | null;
  supersedes_id: number | null;
  captured_by_id: number | null;
  captured_at: string;
  is_superseded: boolean;
  machine_id: number | null;
}

export interface QualityLineSummary {
  challan_line_id: number;
  accepted_qty: number;
  rejected_qty: number;
  remarks: string | null;
}

export interface QualitySummary {
  result: string;
  source: string;
  inspected_by_name: string | null;
  inspected_at: string | null;
  remarks: string | null;
  lines: QualityLineSummary[];
}

export interface GrnSummary {
  status: string;
  erp_status: string | null;
  erp_grn_number: string | null;
  return_pass_number: string | null;
  total_rejected_qty: number;
  approved_at: string | null;
}

export interface AuditOut {
  id: number;
  action: string;
  field: string | null;
  old_value: string | null;
  new_value: string | null;
  is_manual_override: boolean;
  actor_user_id: number | null;
  actor_name: string | null;
  actor_service: string | null;
  created_at: string;
}

// The full pass detail (see Backend/app/schemas.py's PassDetailOut) returned by GET /entries/{id}
// - everything VehicleEntryOut has, plus the material lines, weighments, quality/GRN summaries
// and the audit trail that make up a pass's complete history, consumable or returnable alike.
export interface PassDetailOut extends VehicleEntryOut {
  challan_lines: ChallanLineOut[];
  material_lines: GeneralMaterialLineOut[];
  weighments: WeighmentOut[];
  quality: QualitySummary | null;
  grn: GrnSummary | null;
  audit: AuditOut[];
}
