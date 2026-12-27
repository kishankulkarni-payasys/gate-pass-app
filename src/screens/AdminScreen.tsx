import React, { useState } from 'react';
// @ts-ignore React Native's generated declarations are not resolved with the current moduleResolution.
import { FlatList, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createWeighbridgeMachine, listProjects, listWeighbridgeMachines, updateWeighbridgeMachine } from '../api/projects';
import { createUser, listUsers, updateUser } from '../api/users';
import { extractErrorMessage } from '../api/client';
import { Badge, Card, ErrorText, FieldLabel, Input, MultiSelect, PrimaryButton, Select } from '../components/ui';
import { useToast } from '../components/Toast';
import { ACCENT_DARK, BG, BORDER, BORDER_WIDTH, MUTED, RADIUS, SURFACE, TEXT } from '../components/flat';
import { Project, WeighbridgeMachine } from '../types/projects';
import { AdminUser, PROJECT_SCOPED_ROLES } from '../types/admin';
import { Role } from '../types/auth';

type AdminTab = 'machines' | 'users';

interface RoleOption {
  value: Role;
  label: string;
}

interface MachineRowProps {
  machine: WeighbridgeMachine;
  onPress: () => void;
}

interface MachineModalProps {
  visible: boolean;
  onClose: () => void;
  projects: Project[];
  editing: WeighbridgeMachine | null;
}

interface UserRowProps {
  user: AdminUser;
  projects: Project[];
  onPress: () => void;
}

interface UserModalProps {
  visible: boolean;
  onClose: () => void;
  projects: Project[];
  machines: WeighbridgeMachine[];
  editing: AdminUser | null;
}

interface MachineUpdateVars {
  id: number;
  payload: Parameters<typeof updateWeighbridgeMachine>[1];
}

interface UserUpdateVars {
  id: number;
  payload: Parameters<typeof updateUser>[1];
}

const ROLE_OPTIONS: RoleOption[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'security_guard', label: 'Security guard' },
  { value: 'weighbridge_operator', label: 'Weighbridge operator' },
  { value: 'store_incharge', label: 'Store in-charge' },
  { value: 'quality_inspector', label: 'Quality inspector' },
  { value: 'site_supervisor', label: 'Site supervisor' },
];

const ROLE_LABELS: Record<string, string> = ROLE_OPTIONS.reduce((labels, option) => {
  labels[option.value] = option.label;
  return labels;
}, {} as Record<string, string>);

function toggleId(ids: number[], id: number): number[] {
  return ids.includes(id) ? ids.filter(existing => existing !== id) : [...ids, id];
}

function MachineRow({
  machine,
  onPress,
}: {
  machine: WeighbridgeMachine;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onPress}>
      <Card>
        <View style={styles.rowHeader}>
          <Text style={styles.rowTitle}>{machine.machine_name}</Text>
          <Badge label={machine.status} tone={machine.status === 'active' ? 'good' : 'neutral'} />
        </View>
        <Text style={styles.meta}>
          {machine.project_name} · machine ID {machine.machine_id}
        </Text>
        {machine.location ? <Text style={styles.meta}>{machine.location}</Text> : null}
      </Card>
    </TouchableOpacity>
  );
}

function MachineModal({
  visible,
  onClose,
  projects,
  editing,
}: MachineModalProps): React.ReactElement {
  const [projectId, setProjectId] = useState<number | null>(editing?.project_id ?? null);
  const [machineId, setMachineId] = useState(editing?.machine_id ?? '');
  const [machineName, setMachineName] = useState(editing?.machine_name ?? '');
  const [machineKey, setMachineKey] = useState(editing?.machine_key ?? '');
  const [location, setLocation] = useState(editing?.location ?? '');
  const [status, setStatus] = useState<'active' | 'inactive'>(editing?.status ?? 'active');
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const createMutation = useMutation({ mutationFn: createWeighbridgeMachine });
  const updateMutation = useMutation({
    mutationFn: (vars: { id: number; payload: Parameters<typeof updateWeighbridgeMachine>[1] }) =>
      updateWeighbridgeMachine(vars.id, vars.payload),
  });
  const isPending = createMutation.isPending || updateMutation.isPending;

  const canSubmit = Boolean(projectId && machineId.trim() && machineName.trim() && machineKey.trim());

  function reset() {
    setProjectId(null);
    setMachineId('');
    setMachineName('');
    setMachineKey('');
    setLocation('');
    setStatus('active');
    setError(null);
  }

  async function handleSubmit() {
    if (!canSubmit || !projectId) return;
    setError(null);
    const payload = {
      project_id: projectId,
      machine_id: machineId.trim(),
      machine_name: machineName.trim(),
      machine_key: machineKey.trim(),
      status,
      location: location.trim() || null,
    };
    try {
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.id, payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      await queryClient.invalidateQueries({ queryKey: ['admin', 'machines'] });
      await queryClient.invalidateQueries({ queryKey: ['weighbridge-machines'] });
      showToast(editing ? 'Machine updated' : 'Machine created');
      reset();
      onClose();
    } catch (err) {
      const message = extractErrorMessage(err, 'Could not save this machine. Try again.');
      setError(message);
      showToast(message, 'error');
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView style={styles.screen} contentContainerStyle={styles.modalContent}>
          <Text style={styles.title}>{editing ? 'Edit machine' : 'New machine'}</Text>

          <FieldLabel label="Project" />
          <Select
            label="Select project"
            placeholder="Choose a project"
            value={projectId}
            options={projects.map(project => ({ value: project.id, label: project.name }))}
            onChange={setProjectId}
          />

          <FieldLabel label="Machine ID" />
          <Input value={machineId} onChangeText={setMachineId} placeholder="e.g. WB-01" autoCapitalize="characters" />

          <FieldLabel label="Machine name" />
          <Input value={machineName} onChangeText={setMachineName} placeholder="e.g. Main gate weighbridge" />

          <FieldLabel label="Machine key" />
          <Input value={machineKey} onChangeText={setMachineKey} placeholder="Unique key used by the indicator" autoCapitalize="none" />

          <FieldLabel label="Location (optional)" />
          <Input value={location ?? ''} onChangeText={setLocation} placeholder="e.g. North gate" />

          <FieldLabel label="Status" />
          <View style={styles.segmented}>
            {(['active', 'inactive'] as const).map(value => (
              <TouchableOpacity
                key={value}
                accessibilityRole="button"
                style={[styles.segment, status === value && styles.segmentActive]}
                onPress={() => setStatus(value)}
              >
                <Text style={[styles.segmentText, status === value && styles.segmentTextActive]}>
                  {value === 'active' ? 'Active' : 'Inactive'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <ErrorText message={error} />
          <PrimaryButton
            label={editing ? 'Save machine' : 'Create machine'}
            onPress={handleSubmit}
            disabled={!canSubmit}
            loading={isPending}
          />
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.cancelLink}
            onPress={() => {
              reset();
              onClose();
            }}
          >
            <Text style={styles.cancelLinkText}>Cancel</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function UserRow({ user, projects, onPress }: { user: AdminUser; projects: Project[]; onPress: () => void }) {
  const projectNames = user.project_ids
    .map(id => projects.find(project => project.id === id)?.name)
    .filter(Boolean)
    .join(', ');
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onPress}>
      <Card>
        <View style={styles.rowHeader}>
          <Text style={styles.rowTitle}>{user.full_name}</Text>
          <Badge label={user.is_active ? 'active' : 'inactive'} tone={user.is_active ? 'good' : 'crit'} />
        </View>
        <Text style={styles.meta}>
          @{user.username} · {ROLE_LABELS[user.role] ?? user.role}
        </Text>
        {PROJECT_SCOPED_ROLES.includes(user.role) ? (
          <Text style={styles.meta}>{projectNames || 'No projects assigned'}</Text>
        ) : (
          <Text style={styles.meta}>All projects</Text>
        )}
      </Card>
    </TouchableOpacity>
  );
}

function UserModal({
  visible,
  onClose,
  projects,
  machines,
  editing,
}: {
  visible: boolean;
  onClose: () => void;
  projects: Project[];
  machines: WeighbridgeMachine[];
  editing: AdminUser | null;
}) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [username, setUsername] = useState(editing?.username ?? '');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState(editing?.full_name ?? '');
  const [role, setRole] = useState<Role>(editing?.role ?? 'security_guard');
  const [email, setEmail] = useState(editing?.email ?? '');
  const [contactNo, setContactNo] = useState(editing?.contact_no ?? '');
  const [isActive, setIsActive] = useState(editing?.is_active ?? true);
  const [projectIds, setProjectIds] = useState<number[]>(editing?.project_ids ?? []);
  const [machineIds, setMachineIds] = useState<number[]>(editing?.machine_ids ?? []);
  const [error, setError] = useState<string | null>(null);

  const createMutation = useMutation({ mutationFn: createUser });
  const updateMutation = useMutation({
    mutationFn: (vars: { id: number; payload: Parameters<typeof updateUser>[1] }) => updateUser(vars.id, vars.payload),
  });
  const isPending = createMutation.isPending || updateMutation.isPending;
  const isScoped = PROJECT_SCOPED_ROLES.includes(role);
  const eligibleMachines = machines.filter(machine => projectIds.includes(machine.project_id));

  const canSubmit = Boolean(
    fullName.trim() && (editing || (username.trim() && password.trim())),
  );

  function reset() {
    setUsername('');
    setPassword('');
    setFullName('');
    setRole('security_guard');
    setEmail('');
    setContactNo('');
    setIsActive(true);
    setProjectIds([]);
    setMachineIds([]);
    setError(null);
  }

  function handleProjectsChange(nextProjectIds: number[]) {
    setProjectIds(nextProjectIds);
    // Dropping a project drops any machines under it too — a grant can't outlive its project.
    setMachineIds(machineIds.filter(id => {
      const machineProjectId = machines.find(m => m.id === id)?.project_id;
      return machineProjectId === undefined || nextProjectIds.includes(machineProjectId);
    }));
  }

  async function handleSubmit() {
    if (!canSubmit) return;
    setError(null);
    try {
      if (editing) {
        await updateMutation.mutateAsync({
          id: editing.id,
          payload: {
            full_name: fullName.trim(),
            role,
            is_active: isActive,
            ...(password.trim() ? { password: password.trim() } : {}),
            email: email.trim() || null,
            contact_no: contactNo.trim() || null,
            project_ids: isScoped ? projectIds : [],
            machine_ids: isScoped ? machineIds : [],
          },
        });
      } else {
        await createMutation.mutateAsync({
          username: username.trim(),
          password: password.trim(),
          full_name: fullName.trim(),
          role,
          email: email.trim() || null,
          contact_no: contactNo.trim() || null,
          project_ids: isScoped ? projectIds : [],
          machine_ids: isScoped ? machineIds : [],
        });
      }
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      showToast(editing ? 'User updated' : 'User created');
      reset();
      onClose();
    } catch (err) {
      const message = extractErrorMessage(err, 'Could not save this user. Try again.');
      setError(message);
      showToast(message, 'error');
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView style={styles.screen} contentContainerStyle={styles.modalContent}>
          <Text style={styles.title}>{editing ? 'Edit user' : 'New user'}</Text>

          {editing ? (
            <>
              <FieldLabel label="Username" />
              <Text style={styles.staticValue}>@{editing.username}</Text>
            </>
          ) : (
            <>
              <FieldLabel label="Username" />
              <Input value={username} onChangeText={setUsername} placeholder="Login username" autoCapitalize="none" />
            </>
          )}

          <FieldLabel label={editing ? 'New password (optional)' : 'Password'} />
          <Input
            value={password}
            onChangeText={setPassword}
            placeholder={editing ? 'Leave blank to keep current password' : 'At least 8 characters'}
            secureTextEntry
            autoCapitalize="none"
          />

          <FieldLabel label="Full name" />
          <Input value={fullName} onChangeText={setFullName} placeholder="Full name" />

          <FieldLabel label="Role" />
          <Select
            label="Select role"
            placeholder="Choose a role"
            value={role}
            options={ROLE_OPTIONS}
            onChange={value => value && setRole(value)}
          />

          <FieldLabel label="Email (optional)" />
          <Input value={email ?? ''} onChangeText={setEmail} placeholder="name@example.com" autoCapitalize="none" keyboardType="email-address" />

          <FieldLabel label="Contact number (optional)" />
          <Input value={contactNo ?? ''} onChangeText={setContactNo} placeholder="10-digit number" keyboardType="phone-pad" />

          {editing ? (
            <>
              <FieldLabel label="Status" />
              <View style={styles.segmented}>
                {([true, false] as const).map(value => (
                  <TouchableOpacity
                    key={String(value)}
                    accessibilityRole="button"
                    style={[styles.segment, isActive === value && styles.segmentActive]}
                    onPress={() => setIsActive(value)}
                  >
                    <Text style={[styles.segmentText, isActive === value && styles.segmentTextActive]}>
                      {value ? 'Active' : 'Inactive'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}

          {isScoped ? (
            <>
              <FieldLabel label="Assigned projects" />
              <MultiSelect
                label="Assigned projects"
                placeholder="Choose projects"
                values={projectIds}
                options={projects.map(project => ({ value: project.id, label: project.name }))}
                onChange={handleProjectsChange}
              />

              <FieldLabel label="Assigned machines" />
              {eligibleMachines.length === 0 ? (
                <Text style={styles.hint}>Pick a project above to choose its machines.</Text>
              ) : (
                <View style={styles.chipRow}>
                  {eligibleMachines.map(machine => (
                    <TouchableOpacity
                      key={machine.id}
                      accessibilityRole="button"
                      style={[styles.chip, machineIds.includes(machine.id) && styles.chipActive]}
                      onPress={() => setMachineIds(toggleId(machineIds, machine.id))}
                    >
                      <Text style={[styles.chipText, machineIds.includes(machine.id) && styles.chipTextActive]}>
                        {machine.machine_name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </>
          ) : (
            <Text style={styles.hint}>This role always has access to every project and machine.</Text>
          )}

          <ErrorText message={error} />
          <PrimaryButton
            label={editing ? 'Save user' : 'Create user'}
            onPress={handleSubmit}
            disabled={!canSubmit}
            loading={isPending}
          />
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.cancelLink}
            onPress={() => {
              reset();
              onClose();
            }}
          >
            <Text style={styles.cancelLinkText}>Cancel</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export function AdminScreen() {
  const [tab, setTab] = useState<AdminTab>('machines');
  const [isCreating, setIsCreating] = useState(false);
  const [editingMachine, setEditingMachine] = useState<WeighbridgeMachine | null>(null);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);

  const { data: projects } = useQuery({ queryKey: ['projects'], queryFn: listProjects });
  const machinesQuery = useQuery({ queryKey: ['admin', 'machines'], queryFn: listWeighbridgeMachines });
  const usersQuery = useQuery({ queryKey: ['admin', 'users'], queryFn: listUsers, enabled: tab === 'users' });

  function closeModals() {
    setIsCreating(false);
    setEditingMachine(null);
    setEditingUser(null);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.title}>Admin</Text>
          <PrimaryButton label={tab === 'machines' ? 'New machine' : 'New user'} onPress={() => setIsCreating(true)} />
        </View>

      <View style={styles.segmented}>
        {(['machines', 'users'] as AdminTab[]).map(value => (
          <TouchableOpacity
            key={value}
            accessibilityRole="button"
            style={[styles.segment, tab === value && styles.segmentActive]}
            onPress={() => setTab(value)}
          >
            <Text style={[styles.segmentText, tab === value && styles.segmentTextActive]}>
              {value === 'machines' ? 'Machines' : 'Users'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'machines' ? (
        <FlatList<WeighbridgeMachine>
          data={machinesQuery.data ?? []}
          keyExtractor={(item: WeighbridgeMachine) => String(item.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={!machinesQuery.isLoading ? <Text style={styles.empty}>No machines yet.</Text> : undefined}
          renderItem={({ item }: { item: WeighbridgeMachine }) => <MachineRow machine={item} onPress={() => setEditingMachine(item)} />}
        />
      ) : (
        <FlatList<AdminUser>
          data={usersQuery.data ?? []}
          keyExtractor={(item: AdminUser) => String(item.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={!usersQuery.isLoading ? <Text style={styles.empty}>No users yet.</Text> : undefined}
          renderItem={({ item }: { item: AdminUser }) => <UserRow user={item} projects={projects ?? []} onPress={() => setEditingUser(item)} />}
        />
      )}

      <MachineModal
        visible={(isCreating && tab === 'machines') || editingMachine !== null}
        onClose={closeModals}
        projects={projects ?? []}
        editing={editingMachine}
      />
      <UserModal
        visible={(isCreating && tab === 'users') || editingUser !== null}
        onClose={closeModals}
        projects={projects ?? []}
        machines={machinesQuery.data ?? []}
        editing={editingUser}
      />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1, backgroundColor: BG },
  header: { paddingHorizontal: 16, paddingTop: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: TEXT },
  segmented: {
    flexDirection: 'row',
    backgroundColor: SURFACE,
    borderRadius: RADIUS,
    borderWidth: BORDER_WIDTH,
    borderColor: BORDER,
    padding: 3,
    marginHorizontal: 16,
    marginTop: 12,
  },
  segment: { flex: 1, paddingVertical: 9, borderRadius: RADIUS - 4, alignItems: 'center' },
  segmentActive: { backgroundColor: ACCENT_DARK.primary },
  segmentText: { color: MUTED, fontSize: 13, fontWeight: '600' },
  segmentTextActive: { color: '#fff', fontWeight: '700' },
  list: { padding: 16, paddingTop: 10 },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowTitle: { fontSize: 15, fontWeight: '700', color: TEXT },
  meta: { fontSize: 12.5, color: MUTED, marginTop: 4 },
  empty: { textAlign: 'center', color: MUTED, marginTop: 40 },
  modalContent: { padding: 16, paddingBottom: 40 },
  staticValue: { fontSize: 14, color: TEXT, fontWeight: '600', paddingVertical: 11 },
  hint: { color: MUTED, fontSize: 12, lineHeight: 17, marginTop: 4, marginBottom: 6, fontWeight: '500' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: BORDER_WIDTH, borderColor: BORDER, backgroundColor: SURFACE, borderRadius: RADIUS, paddingVertical: 7, paddingHorizontal: 14 },
  chipActive: { backgroundColor: ACCENT_DARK.primary, borderColor: ACCENT_DARK.primary },
  chipText: { color: MUTED, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#fff', fontWeight: '700' },
  cancelLink: { alignItems: 'center', marginTop: 14 },
  cancelLinkText: { color: MUTED, fontSize: 13, fontWeight: '600' },
});
