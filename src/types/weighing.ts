export type WeighmentKind = 'gross' | 'tare';
export type WeighmentSource = 'indicator' | 'manual';
export type WeightUnit = 'kg' | 'ton';

export interface IndicatorReading {
  available: boolean;
  weight_kg: number | null;
  stable: boolean | null;
  frame_ref: string | null;
  read_at: string | null;
}

export interface WeighmentCreateRequest {
  kind: WeighmentKind;
  source: WeighmentSource;
  weight?: number | null;
  unit?: WeightUnit | null;
  manual_reason?: string | null;
  supersede_reason?: string | null;
  machine_key: string;
}

export interface Weighment {
  id: number;
  kind: string;
  weight: number;
  unit: string;
  source: string;
  captured_at: string;
}
