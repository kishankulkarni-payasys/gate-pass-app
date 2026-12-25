export interface Project {
  id: number;
  name: string;
  status: 'active' | 'inactive';
  created_at: string;
}

export interface WeighbridgeMachine {
  id: number;
  project_id: number;
  project_name: string;
  machine_id: string;
  machine_name: string;
  machine_key: string;
  status: 'active' | 'inactive';
  location: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeighbridgeMachineCreateRequest {
  project_id: number;
  machine_id: string;
  machine_name: string;
  machine_key: string;
  status: 'active' | 'inactive';
  location?: string | null;
}

export interface WeighbridgeMachineUpdateRequest {
  project_id?: number;
  machine_id?: string;
  machine_name?: string;
  machine_key?: string;
  status?: 'active' | 'inactive';
  location?: string | null;
}
