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

export interface VehicleEntryCreate {
  vehicle_number: string;
  project_id: number;
  machine_key: string;
  driver_name: string;
  driver_phone?: string | null;
  pass_type: PassType;
  po_number?: string | null;
  challan_number?: string | null;
  challan_lines?: ChallanLineIn[];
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
