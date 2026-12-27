import React, { useMemo, useState } from 'react';
// @ts-ignore react-native types require a compatible TypeScript module resolution setting
import { ActivityIndicator, Modal, ScrollView, SectionList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { approveGrn, editGrnLines, getGrn, listStoreWork, retryGrnPost, startGrn } from '../api/grn';
import { extractErrorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Badge, ErrorText, Input, PrimaryButton } from '../components/ui';
import { useToast } from '../components/Toast';
import { ACCENT_DARK, BG, BORDER, BORDER_WIDTH, MUTED, RADIUS, SURFACE, TEXT } from '../components/flat';
import { ErpStatus, GrnLineOut, GrnOut, GrnWorkGroup, GrnWorkItem } from '../types/grn';

const GROUP_ORDER: GrnWorkGroup[] = ['send_for_inspection', 'ready_for_grn', 'draft', 'pending_post', 'approved'];

const GROUP_LABELS: Record<GrnWorkGroup, string> = {
  send_for_inspection: 'Waiting for quality inspection',
  ready_for_grn: 'Ready to start GRN',
  draft: 'GRN drafts',
  pending_post: 'Approved · pending ERP post',
  approved: 'Approved',
};

const ERP_BADGE: Record<ErpStatus, { label: string; tone: 'neutral' | 'warn' | 'good' | 'crit' }> = {
  not_required: { label: 'No ERP post needed', tone: 'neutral' },
  pending: { label: 'ERP post pending', tone: 'warn' },
  posted: { label: 'Posted to ERP', tone: 'good' },
  failed: { label: 'ERP post failed', tone: 'crit' },
};

function formatMinutes(minutes: number | null): string {
  if (minutes === null) return '';
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function WorkItemRow({
  item,
  canAct,
  onStart,
  onOpen,
  starting,
}: {
  item: GrnWorkItem;
  canAct: boolean;
  onStart: () => void;
  onOpen: () => void;
  starting: boolean;
}) {
  const meta = [item.supplier, item.po_number ? `PO ${item.po_number}` : null, item.challan_number ? `Challan ${item.challan_number}` : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.card}>
      <View style={styles.rowHeader}>
        <Text style={styles.vehicle}>{item.vehicle_number}</Text>
        {item.erp_status ? <Badge label={ERP_BADGE[item.erp_status].label} tone={ERP_BADGE[item.erp_status].tone} /> : null}
      </View>
      {meta ? <Text style={styles.meta}>{meta}</Text> : null}
      <Text style={styles.meta}>
        {item.pass_state}
        {item.minutes_in_state !== null ? ` · ${formatMinutes(item.minutes_in_state)} in state` : ''}
      </Text>
      {item.erp_last_error ? <Text style={styles.errorHint}>{item.erp_last_error}</Text> : null}

      {item.group === 'send_for_inspection' ? (
        <Text style={styles.hint}>This vehicle hasn't been through quality inspection yet.</Text>
      ) : canAct && item.group === 'ready_for_grn' ? (
        <PrimaryButton label="Start GRN" onPress={onStart} loading={starting} />
      ) : (
        <TouchableOpacity accessibilityRole="button" style={styles.openLink} onPress={onOpen}>
          <Text style={styles.openLinkText}>{canAct ? 'Open GRN' : 'View GRN'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function GrnLineEditor({
  line,
  value,
  onChange,
}: {
  line: GrnLineOut;
  value: { received: string; accepted: string; rejected: string; remarks: string };
  onChange: (next: { received: string; accepted: string; rejected: string; remarks: string }) => void;
}) {
  return (
    <View style={styles.lineCard}>
      <Text style={styles.lineTitle}>
        {line.material} <Text style={styles.lineUom}>({line.uom})</Text>
      </Text>
      <Text style={styles.meta}>
        Challan {line.challan_qty}
        {line.po_qty !== null ? ` · PO ${line.po_qty}` : ''}
        {line.quality_accepted_qty !== null ? ` · Quality accepted ${line.quality_accepted_qty}` : ''}
      </Text>
      <View style={styles.lineQtyRow}>
        <View style={styles.lineQtyField}>
          <Text style={styles.lineQtyLabel}>Received</Text>
          <Input value={value.received} onChangeText={(text: string) => onChange({ ...value, received: text })} keyboardType="decimal-pad" />
        </View>
        <View style={styles.lineQtyField}>
          <Text style={styles.lineQtyLabel}>Accepted</Text>
          <Input value={value.accepted} onChangeText={(text: string) => onChange({ ...value, accepted: text })} keyboardType="decimal-pad" />
        </View>
        <View style={styles.lineQtyField}>
          <Text style={styles.lineQtyLabel}>Rejected</Text>
          <Input value={value.rejected} onChangeText={(text: string) => onChange({ ...value, rejected: text })} keyboardType="decimal-pad" />
        </View>
      </View>
      <Input value={value.remarks} onChangeText={(text: string) => onChange({ ...value, remarks: text })} placeholder="Remarks (optional)" style={styles.remarksInput} />
      {line.flags.length > 0 ? <Text style={styles.flagText}>⚠ {line.flags.join(', ').replace(/_/g, ' ')}</Text> : null}
    </View>
  );
}

function GrnLineReadout({ line }: { line: GrnLineOut }) {
  return (
    <View style={styles.lineCard}>
      <Text style={styles.lineTitle}>
        {line.material} <Text style={styles.lineUom}>({line.uom})</Text>
      </Text>
      <Row label="Received" value={line.received_qty} />
      <Row label="Accepted" value={line.accepted_qty} />
      <Row label="Rejected" value={line.rejected_qty} />
      {line.remarks ? <Row label="Remarks" value={line.remarks} /> : null}
      {line.flags.length > 0 ? <Text style={styles.flagText}>⚠ {line.flags.join(', ').replace(/_/g, ' ')}</Text> : null}
    </View>
  );
}

type LineEditState = Record<number, { received: string; accepted: string; rejected: string; remarks: string }>;

function linesToEditState(lines: GrnLineOut[]): LineEditState {
  const next: LineEditState = {};
  for (const line of lines) {
    next[line.id] = {
      received: String(line.received_qty),
      accepted: String(line.accepted_qty),
      rejected: String(line.rejected_qty),
      remarks: line.remarks ?? '',
    };
  }
  return next;
}

function GrnDetailBody({ grn, item, canAct, onClose }: { grn: GrnOut; item: GrnWorkItem; canAct: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [edits, setEdits] = useState<LineEditState>(() => linesToEditState(grn.lines));
  const [error, setError] = useState<string | null>(null);

  function invalidate() {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: ['grn', 'detail', item.entry_id] }),
      queryClient.invalidateQueries({ queryKey: ['grn', 'work'] }),
    ]);
  }

  const saveMutation = useMutation({
    mutationFn: () =>
      editGrnLines(
        item.entry_id,
        grn.lines.map(line => ({
          id: line.id,
          received_qty: Number(edits[line.id]?.received),
          accepted_qty: Number(edits[line.id]?.accepted),
          rejected_qty: Number(edits[line.id]?.rejected),
          remarks: edits[line.id]?.remarks || null,
        })),
      ),
    onSuccess: async data => {
      setEdits(linesToEditState(data.lines));
      await invalidate();
      showToast('Changes saved');
    },
    onError: err => {
      const message = extractErrorMessage(err, 'Could not save these changes. Try again.');
      setError(message);
      showToast(message, 'error');
    },
  });

  const approveMutation = useMutation({
    mutationFn: () => approveGrn(item.entry_id),
    onSuccess: async () => {
      await invalidate();
      showToast('GRN approved');
    },
    onError: err => {
      const message = extractErrorMessage(err, 'Could not approve this GRN. Try again.');
      setError(message);
      showToast(message, 'error');
    },
  });

  const retryMutation = useMutation({
    mutationFn: () => retryGrnPost(item.entry_id),
    onSuccess: async () => {
      await invalidate();
      showToast('ERP post retried');
    },
    onError: err => {
      const message = extractErrorMessage(err, 'Could not retry the ERP post. Try again.');
      setError(message);
      showToast(message, 'error');
    },
  });

  const erpBadge = grn.erp_status ? ERP_BADGE[grn.erp_status] : null;
  const isDraft = grn.status === 'draft';
  const weigherNames = grn.weighed_by.map(person => person.full_name).join(', ');

  return (
    <ScrollView contentContainerStyle={styles.modalContent}>
      <View style={styles.rowHeader}>
        <Text style={styles.title}>{item.vehicle_number}</Text>
        <Badge label={isDraft ? 'Draft' : 'Approved'} tone={isDraft ? 'warn' : 'good'} />
      </View>
      <Text style={styles.subtitle}>
        {[item.supplier, item.po_number ? `PO ${item.po_number}` : null, item.challan_number ? `Challan ${item.challan_number}` : null]
          .filter(Boolean)
          .join(' · ')}
      </Text>

      <View style={styles.summaryCard}>
        <Row label="Received total" value={grn.total_received_qty} />
        <Row label="Accepted total" value={grn.total_accepted_qty} />
        <Row label="Rejected total" value={grn.total_rejected_qty} />
        {grn.quality_result ? <Row label="Quality result" value={grn.quality_result} /> : null}
        {grn.inspected_by_name ? <Row label="Inspected by" value={grn.inspected_by_name} /> : null}
        {weigherNames ? <Row label="Weighed by" value={weigherNames} /> : null}
      </View>

      {grn.current_user_weighed && isDraft ? (
        <Text style={styles.warningBanner}>
          You captured a weighment on this pass — you won't be able to approve this GRN yourself (segregation of duty).
        </Text>
      ) : null}

      <Text style={styles.sectionTitle}>Lines</Text>
      {grn.lines.map(line =>
        isDraft && canAct ? (
          <GrnLineEditor
            key={line.id}
            line={line}
            value={edits[line.id] ?? { received: '', accepted: '', rejected: '', remarks: '' }}
            onChange={next => setEdits(prev => ({ ...prev, [line.id]: next }))}
          />
        ) : (
          <GrnLineReadout key={line.id} line={line} />
        ),
      )}

      {!isDraft ? (
        <View style={styles.summaryCard}>
          <Text style={styles.sectionTitle}>ERP posting</Text>
          {erpBadge ? <Badge label={erpBadge.label} tone={erpBadge.tone} /> : null}
          {grn.erp_grn_number ? <Row label="ERP GRN number" value={grn.erp_grn_number} /> : null}
          {grn.erp_last_error ? <Row label="Last error" value={grn.erp_last_error} /> : null}
          {grn.return_pass_number ? <Row label="Return pass" value={grn.return_pass_number} /> : null}
        </View>
      ) : null}

      <ErrorText message={error} />

      {canAct && isDraft ? (
        <>
          <PrimaryButton label="Save changes" onPress={() => { setError(null); saveMutation.mutate(); }} loading={saveMutation.isPending} />
          <PrimaryButton
            label="Approve GRN"
            onPress={() => { setError(null); approveMutation.mutate(); }}
            loading={approveMutation.isPending}
            disabled={grn.current_user_weighed}
          />
        </>
      ) : null}
      {canAct && !isDraft && (grn.erp_status === 'pending' || grn.erp_status === 'failed') ? (
        <PrimaryButton label="Retry ERP post" onPress={() => { setError(null); retryMutation.mutate(); }} loading={retryMutation.isPending} />
      ) : null}

      <TouchableOpacity accessibilityRole="button" style={styles.cancelLink} onPress={onClose}>
        <Text style={styles.cancelLinkText}>Close</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function GrnDetailModal({ item, canAct, onClose }: { item: GrnWorkItem | null; canAct: boolean; onClose: () => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ['grn', 'detail', item?.entry_id],
    queryFn: () => getGrn(item!.entry_id),
    enabled: item !== null,
  });

  return (
    <Modal visible={item !== null} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView {...({ style: styles.screen } as any)}>
        {isLoading || !data || !item ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={ACCENT_DARK.primary} />
          </View>
        ) : (
          <GrnDetailBody key={data.id} grn={data} item={item} canAct={canAct} onClose={onClose} />
        )}
      </SafeAreaView>
    </Modal>
  );
}

export function GrnScreen() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const canAct = user?.role === 'admin' || user?.role === 'store_incharge';
  const [filter, setFilter] = useState<GrnWorkGroup | 'all'>('all');
  const [selected, setSelected] = useState<GrnWorkItem | null>(null);
  const [startingId, setStartingId] = useState<number | null>(null);

  const { data, isLoading } = useQuery({ queryKey: ['grn', 'work'], queryFn: () => listStoreWork() });
  const items = data ?? [];

  const startMutation = useMutation({
    mutationFn: (entryId: number) => startGrn(entryId),
    onMutate: entryId => setStartingId(entryId),
    onSuccess: async (_grn, entryId) => {
      await queryClient.invalidateQueries({ queryKey: ['grn', 'work'] });
      const item = items.find(candidate => candidate.entry_id === entryId);
      if (item) setSelected({ ...item, group: 'draft', grn_status: 'draft' });
      showToast('GRN started');
    },
    onError: err => showToast(extractErrorMessage(err, 'Could not start this GRN. Try again.'), 'error'),
    onSettled: () => setStartingId(null),
  });

  const sections = useMemo(() => {
    const visible = filter === 'all' ? items : items.filter(item => item.group === filter);
    return GROUP_ORDER.map(group => ({
      title: GROUP_LABELS[group],
      data: visible.filter(item => item.group === group),
    })).filter(section => section.data.length > 0);
  }, [items, filter]);

  return (
    <SafeAreaView {...({ style: styles.screen } as any)}>
      <View style={styles.header}>
        <Text style={styles.title}>GRN · Store</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
        contentContainerStyle={styles.chipRow}
      >
        {(['all', ...GROUP_ORDER] as const).map(value => (
          <TouchableOpacity
            key={value}
            accessibilityRole="button"
            style={[styles.chip, filter === value && styles.chipActive]}
            onPress={() => setFilter(value)}
          >
            <Text style={[styles.chipText, filter === value && styles.chipTextActive]}>
              {value === 'all' ? 'All' : GROUP_LABELS[value]}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <SectionList
        style={styles.sectionList}
        sections={sections}
        keyExtractor={(item: GrnWorkItem) => String(item.entry_id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={!isLoading ? <Text style={styles.empty}>Nothing here right now.</Text> : undefined}
        renderSectionHeader={({ section }: { section: { title: string } }) => (
          <Text style={styles.sectionHeader}>{section.title}</Text>
        )}
        renderItem={({ item }: { item: GrnWorkItem }) => (
          <WorkItemRow
            item={item}
            canAct={canAct}
            starting={startingId === item.entry_id}
            onStart={() => startMutation.mutate(item.entry_id)}
            onOpen={() => setSelected(item)}
          />
        )}
      />

      <GrnDetailModal item={selected} canAct={canAct} onClose={() => setSelected(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  header: { paddingHorizontal: 16, paddingTop: 12 },
  title: { fontSize: 22, fontWeight: '700', color: TEXT },
  list: { padding: 16, paddingTop: 10 },
  empty: { textAlign: 'center', color: MUTED, marginTop: 40 },
  sectionHeader: { fontSize: 12.5, fontWeight: '700', color: MUTED, letterSpacing: 0.3, marginTop: 14, marginBottom: 8, backgroundColor: BG },

  chipScroll: { flexGrow: 0, flexShrink: 0 },
  chipRow: { paddingHorizontal: 16, paddingVertical: 10, alignItems: 'center' },
  sectionList: { flex: 1 },
  chip: { borderWidth: BORDER_WIDTH, borderColor: BORDER, backgroundColor: SURFACE, borderRadius: RADIUS, paddingVertical: 7, paddingHorizontal: 14, marginRight: 8, alignSelf: 'flex-start' },
  chipActive: { backgroundColor: ACCENT_DARK.primary, borderColor: ACCENT_DARK.primary },
  chipText: { color: MUTED, fontSize: 12.5, fontWeight: '600' },
  chipTextActive: { color: '#fff', fontWeight: '700' },

  card: { backgroundColor: SURFACE, borderRadius: RADIUS, borderWidth: BORDER_WIDTH, borderColor: BORDER, padding: 16, marginBottom: 14 },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  vehicle: { fontSize: 18, fontWeight: '800', color: TEXT },
  meta: { fontSize: 12.5, color: MUTED, marginTop: 4 },
  hint: { color: MUTED, fontSize: 12.5, lineHeight: 17, marginTop: 10, fontWeight: '500' },
  errorHint: { color: ACCENT_DARK.orange, fontSize: 12, fontWeight: '600', marginTop: 4 },

  openLink: { marginTop: 10, alignSelf: 'flex-start' },
  openLinkText: { color: ACCENT_DARK.primary, fontSize: 13, fontWeight: '700' },

  loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  modalContent: { padding: 16, paddingBottom: 40 },
  subtitle: { fontSize: 13, color: MUTED, fontWeight: '600', marginTop: 2, marginBottom: 4 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: TEXT, marginTop: 14, marginBottom: 8 },

  summaryCard: { backgroundColor: SURFACE, borderRadius: RADIUS, borderWidth: BORDER_WIDTH, borderColor: BORDER, padding: 14, marginTop: 10, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  rowLabel: { color: MUTED, fontSize: 13 },
  rowValue: { color: TEXT, fontSize: 13, fontWeight: '600' },

  warningBanner: {
    backgroundColor: '#FDECEA',
    color: ACCENT_DARK.orange,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
    padding: 12,
    borderRadius: RADIUS,
    marginTop: 12,
  },

  lineCard: { backgroundColor: BG, borderRadius: RADIUS, padding: 12, marginBottom: 10 },
  lineTitle: { fontSize: 14, fontWeight: '700', color: TEXT },
  lineUom: { fontWeight: '500', color: MUTED },
  lineQtyRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  lineQtyField: { flex: 1 },
  lineQtyLabel: { color: MUTED, fontSize: 11, fontWeight: '700', marginBottom: 4 },
  remarksInput: { marginTop: 8 },
  flagText: { color: ACCENT_DARK.orange, fontSize: 11.5, fontWeight: '600', marginTop: 8 },

  cancelLink: { alignItems: 'center', marginTop: 14 },
  cancelLinkText: { color: MUTED, fontSize: 13, fontWeight: '600' },
});
