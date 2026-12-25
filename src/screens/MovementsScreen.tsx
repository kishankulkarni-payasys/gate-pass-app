import React, { useState } from 'react';
// @ts-ignore React Native declarations require a newer moduleResolution setting.
import { FlatList, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { approveMovement, draftMovement, getDisposition, listMovements } from '../api/gatepass';
import { listProjects } from '../api/projects';
import { useAuth } from '../auth/AuthContext';
import { Badge, Card, ErrorText, FieldLabel, Input, PrimaryButton } from '../components/ui';
import { extractErrorMessage } from '../api/client';
import { ItemType, MovementIntent, MovementOut, MovementStatus, MovementSubjectType, SourceDocType } from '../types/gatepass';

interface MovementRowProps {
  movement: MovementOut;
  onApprove: () => void;
  canApprove: boolean;
}

interface DraftMovementModalProps {
  visible: boolean;
  onClose: () => void;
}

const ITEM_TYPE_LABELS: Record<ItemType, string> = {
  capitalized: 'Capitalized asset (Transferable)',
  consumable: 'Consumable (Returnable)',
};

const SOURCE_DOC_LABELS: Record<SourceDocType, string> = {
  po: 'Purchase order',
  issue_stn: 'Issue STN',
  transfer_doc: 'Transfer doc',
};

const STATUS_TONE: Record<MovementStatus, 'neutral' | 'warn' | 'good' | 'crit'> = {
  DRAFT: 'neutral',
  OUT_APPROVED: 'warn',
  IN_TRANSIT: 'warn',
  CLOSED: 'good',
};

function MovementRow({ movement, onApprove, canApprove }: MovementRowProps) {
  return (
    <Card>
      <View style={styles.rowHeader}>
        <Text style={styles.docNo}>{movement.transfer_doc_no}</Text>
        <Badge label={movement.status} tone={STATUS_TONE[movement.status] ?? 'neutral'} />
      </View>
      <Text style={styles.meta}>
        {movement.item} · qty {movement.qty} · {movement.subject_type} {movement.subject_ref}
      </Text>
      <Text style={styles.meta}>
        {movement.source_node_project_id ?? '—'} → {movement.dest_node_project_id}
        {movement.effect ? ` · effect ${movement.effect}` : ''}
      </Text>
      {movement.status === 'DRAFT' && canApprove ? (
        <TouchableOpacity accessibilityRole="button" style={styles.approveButton} onPress={onApprove}>
          <Text style={styles.approveButtonText}>Approve</Text>
        </TouchableOpacity>
      ) : null}
    </Card>
  );
}

function DraftMovementModal({ visible, onClose }: DraftMovementModalProps) {
  const queryClient = useQueryClient();
  const { data: projects } = useQuery({ queryKey: ['projects'], queryFn: listProjects });
  const draftMutation = useMutation({ mutationFn: draftMovement });

  const [itemType, setItemType] = useState<ItemType>('capitalized');
  const [sourceDocType, setSourceDocType] = useState<SourceDocType>('transfer_doc');
  const [subjectRef, setSubjectRef] = useState('');
  const [item, setItem] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [intent, setIntent] = useState<MovementIntent>('give');
  const [sourceProjectId, setSourceProjectId] = useState<number | null>(null);
  const [destProjectId, setDestProjectId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const subjectType: MovementSubjectType = itemType === 'capitalized' ? 'asset' : 'returnable';

  // Ask the backend's own classification table (app/disposition_router.py) which flow this
  // item-type/source-doc combination belongs to, instead of guessing transferable/returnable here.
  const dispositionQuery = useQuery({
    queryKey: ['disposition', itemType, sourceDocType],
    queryFn: () => getDisposition(itemType, sourceDocType),
  });
  const disposition = dispositionQuery.data;

  const canSubmit = Boolean(
    subjectRef.trim() && item.trim() && Number(quantity) > 0 && sourceProjectId && destProjectId &&
      disposition && !disposition.needs_confirm && disposition.disposition,
  );

  async function handleSubmit() {
    if (!canSubmit || !sourceProjectId || !destProjectId || !disposition?.disposition) return;
    setError(null);
    try {
      await draftMutation.mutateAsync({
        subject_type: subjectType,
        subject_ref: subjectRef.trim(),
        item: item.trim(),
        quantity: Number(quantity),
        disposition: disposition.disposition,
        intent: subjectType === 'asset' ? intent : null,
        source_project_id: sourceProjectId,
        dest_project_id: destProjectId,
      });
      await queryClient.invalidateQueries({ queryKey: ['movements'] });
      setSubjectRef('');
      setItem('');
      setQuantity('1');
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not draft this movement. Try again.'));
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView>
        <View style={styles.screen}>
          <ScrollView contentContainerStyle={styles.modalContent}>
          <Text style={styles.title}>Draft a movement</Text>

          <FieldLabel label="Item type" />
          <View style={styles.segmented}>
            {(['capitalized', 'consumable'] as ItemType[]).map(value => (
              <TouchableOpacity
                key={value}
                accessibilityRole="button"
                style={[styles.segment, itemType === value && styles.segmentActive]}
                onPress={() => setItemType(value)}
              >
                <Text style={[styles.segmentText, itemType === value && styles.segmentTextActive]}>
                  {value === 'capitalized' ? 'Capitalized asset' : 'Consumable'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {itemType === 'consumable' ? (
            <>
              <FieldLabel label="Moving via" />
              <View style={styles.segmented}>
                {(['issue_stn', 'transfer_doc'] as SourceDocType[]).map(value => (
                  <TouchableOpacity
                    key={value}
                    accessibilityRole="button"
                    style={[styles.segment, sourceDocType === value && styles.segmentActive]}
                    onPress={() => setSourceDocType(value)}
                  >
                    <Text style={[styles.segmentText, sourceDocType === value && styles.segmentTextActive]}>
                      {SOURCE_DOC_LABELS[value]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}

          {disposition?.needs_confirm ? (
            <Text style={styles.flowWarning}>
              {ITEM_TYPE_LABELS[itemType]} via {SOURCE_DOC_LABELS[sourceDocType]} isn't a recognized flow — a
              consumable bought on a purchase order belongs on an inward pass, not here.
            </Text>
          ) : disposition?.disposition ? (
            <Text style={styles.flowResult}>
              Flow: <Text style={styles.flowResultValue}>{disposition.disposition === 'transferable' ? 'Transferable' : 'Returnable'}</Text>
            </Text>
          ) : null}

          <FieldLabel label={subjectType === 'asset' ? 'Asset code' : 'Returnable lot code'} />
          <Input value={subjectRef} onChangeText={setSubjectRef} autoCapitalize="characters" placeholder="e.g. AST-2026-00001" />

          <FieldLabel label="Item" />
          <Input value={item} onChangeText={setItem} placeholder="What it is" />

          <FieldLabel label="Quantity" />
          <Input value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" />

          {subjectType === 'asset' ? (
            <>
              <FieldLabel label="Intent" />
              <View style={styles.segmented}>
                {(['give', 'lend'] as MovementIntent[]).map(value => (
                  <TouchableOpacity
                    key={value}
                    accessibilityRole="button"
                    style={[styles.segment, intent === value && styles.segmentActive]}
                    onPress={() => setIntent(value)}
                  >
                    <Text style={[styles.segmentText, intent === value && styles.segmentTextActive]}>
                      {value === 'give' ? 'Give away' : 'Lend'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}

          <FieldLabel label="From project" />
          <View style={styles.chipRow}>
            {(projects ?? []).map(project => (
              <TouchableOpacity
                key={project.id}
                accessibilityRole="button"
                style={[styles.chip, sourceProjectId === project.id && styles.chipActive]}
                onPress={() => setSourceProjectId(project.id)}
              >
                <Text style={[styles.chipText, sourceProjectId === project.id && styles.chipTextActive]}>{project.name}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <FieldLabel label="To project" />
          <View style={styles.chipRow}>
            {(projects ?? []).map(project => (
              <TouchableOpacity
                key={project.id}
                accessibilityRole="button"
                style={[styles.chip, destProjectId === project.id && styles.chipActive]}
                onPress={() => setDestProjectId(project.id)}
              >
                <Text style={[styles.chipText, destProjectId === project.id && styles.chipTextActive]}>{project.name}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <ErrorText message={error} />
          <PrimaryButton label="Draft movement" onPress={handleSubmit} disabled={!canSubmit} loading={draftMutation.isPending} />
          <TouchableOpacity accessibilityRole="button" style={styles.cancelLink} onPress={onClose}>
            <Text style={styles.cancelLinkText}>Cancel</Text>
          </TouchableOpacity>
        </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

export function MovementsScreen() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: movements, isLoading } = useQuery({ queryKey: ['movements'], queryFn: () => listMovements() });
  const approveMutation = useMutation({ mutationFn: approveMovement });
  const [isDrafting, setIsDrafting] = useState(false);

  const canDraft = user?.role === 'admin' || user?.role === 'store_incharge';

  async function handleApprove(movementId: number) {
    await approveMutation.mutateAsync(movementId);
    await queryClient.invalidateQueries({ queryKey: ['movements'] });
  }

  return (
    <SafeAreaView>
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.title}>Movements</Text>
          {canDraft ? <PrimaryButton label="Draft new" onPress={() => setIsDrafting(true)} /> : null}
        </View>
        <FlatList
          data={movements ?? []}
        keyExtractor={(item: MovementOut) => String(item.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={!isLoading ? <Text style={styles.empty}>No movements yet.</Text> : undefined}
        renderItem={({ item }: { item: MovementOut }) => (
          <MovementRow movement={item} canApprove={canDraft} onApprove={() => handleApprove(item.id)} />
        )}
      />
      <DraftMovementModal visible={isDrafting} onClose={() => setIsDrafting(false)} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f8fa' },
  header: { paddingHorizontal: 16, paddingTop: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: '#15263a' },
  list: { padding: 16, paddingTop: 10 },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  docNo: { fontSize: 15, fontWeight: '700', color: '#15263a' },
  meta: { fontSize: 12.5, color: '#526171', marginTop: 4 },
  approveButton: { marginTop: 10, backgroundColor: '#1d3a6e', borderRadius: 8, paddingVertical: 9, alignItems: 'center' },
  approveButtonText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  empty: { textAlign: 'center', color: '#8a97a6', marginTop: 40 },
  modalContent: { padding: 16, paddingBottom: 40 },
  segmented: { flexDirection: 'row', backgroundColor: '#eef1f4', borderRadius: 10, padding: 3 },
  segment: { flex: 1, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  segmentActive: { backgroundColor: '#fff' },
  segmentText: { color: '#526171', fontSize: 13, fontWeight: '600' },
  segmentTextActive: { color: '#1d3a6e' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#dce2e8', borderRadius: 999, paddingVertical: 7, paddingHorizontal: 14 },
  chipActive: { backgroundColor: '#e7edf7', borderColor: '#1d3a6e' },
  chipText: { color: '#526171', fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#1d3a6e' },
  cancelLink: { alignItems: 'center', marginTop: 14 },
  cancelLinkText: { color: '#6b7785', fontSize: 13, fontWeight: '600' },
  flowResult: { fontSize: 12.5, color: '#526171', marginTop: 10 },
  flowResultValue: { fontWeight: '700', color: '#1d3a6e' },
  flowWarning: { fontSize: 12, color: '#a92729', marginTop: 10, lineHeight: 17 },
});
