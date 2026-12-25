import apiClient from './client';
import {
  Project,
  WeighbridgeMachine,
  WeighbridgeMachineCreateRequest,
  WeighbridgeMachineUpdateRequest,
} from '../types/projects';

export async function listProjects(): Promise<Project[]> {
  const { data } = await apiClient.get<Project[]>('/projects');
  return data;
}

export async function listWeighbridgeMachines(): Promise<WeighbridgeMachine[]> {
  const { data } = await apiClient.get<WeighbridgeMachine[]>('/weighbridge-machines');
  return data;
}

// Admin-only: assigns the machine to payload.project_id. See Backend/app/routers/weighbridge_machines.py.
export async function createWeighbridgeMachine(payload: WeighbridgeMachineCreateRequest): Promise<WeighbridgeMachine> {
  const { data } = await apiClient.post<WeighbridgeMachine>('/weighbridge-machines', payload);
  return data;
}

// Admin-only. Reassigning project_id drops any existing user-machine access grants (server-side).
export async function updateWeighbridgeMachine(
  machineId: number,
  payload: WeighbridgeMachineUpdateRequest,
): Promise<WeighbridgeMachine> {
  const { data } = await apiClient.patch<WeighbridgeMachine>(`/weighbridge-machines/${machineId}`, payload);
  return data;
}
