/** Mirrors Backend/app/routers/gate_in.py's /config and /ocr response models. */

export type OcrDocType = 'plate' | 'po' | 'challan';

export interface GateInConfigOut {
  ocr_enabled: boolean;
  po_lookup_enabled: boolean;
  ocr_confidence_threshold: number;
  max_challan_lines: number;
}

export interface OcrLineOut {
  material: string;
  quantity: number | null;
  uom: string | null;
  confidence: number | null;
}

export interface OcrResultOut {
  doc_type: OcrDocType;
  confidence: number | null;
  plate: string | null;
  po_number: string | null;
  supplier_name: string | null;
  challan_number: string | null;
  lines: OcrLineOut[];
  field_confidence: Record<string, number>;
}
