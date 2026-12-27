import React, { useState } from 'react';
// @ts-ignore React Native's generated declarations aren't resolved by this project's moduleResolution.
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { exitEntry, getEntry } from '../api/entries';
import { Badge, Card, ErrorText, PrimaryButton } from '../components/ui';
import { useToast } from '../components/Toast';
import { extractErrorMessage } from '../api/client';

const StyledSafeAreaView = SafeAreaView as React.ComponentType<
  React.PropsWithChildren<{ style?: any }>
>;

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export function EntryDetailScreen({ route, navigation }: { route: any; navigation: any }) {
  const { entryId } = route.params as { entryId: number };
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { data: entry, isLoading } = useQuery({
    queryKey: ['entries', entryId],
    queryFn: () => getEntry(entryId),
  });

  const [isExiting, setIsExiting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleExit() {
    if (isExiting) return;
    setIsExiting(true);
    setError(null);
    try {
      await exitEntry(entryId);
      await queryClient.invalidateQueries({ queryKey: ['entries'] });
      showToast('Vehicle gated out');
      navigation.goBack();
    } catch (err) {
      const message = extractErrorMessage(err, 'Could not gate this pass out. Try again.');
      setError(message);
      showToast(message, 'error');
    } finally {
      setIsExiting(false);
    }
  }

  if (isLoading || !entry) {
    return (
      <StyledSafeAreaView style={styles.screen}>
        <Text style={styles.loading}>Loading...</Text>
      </StyledSafeAreaView>
    );
  }

  const canExit = entry.exit_time === null;

  return (
    <StyledSafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.vehicle}>{entry.vehicle_number}</Text>
          <Badge label={entry.display_state ?? entry.pass_state} />
        </View>

        <Card>
          <Row label="Pass type" value={entry.pass_type === 'inward' ? 'Inward' : 'General'} />
          <Row label="Driver" value={entry.driver_name} />
          {entry.driver_phone ? <Row label="Phone" value={entry.driver_phone} /> : null}
          <Row label="Project" value={entry.project_name ?? '—'} />
          <Row label="Entry time" value={new Date(entry.entry_time).toLocaleString()} />
          {entry.exit_time ? <Row label="Exit time" value={new Date(entry.exit_time).toLocaleString()} /> : null}
        </Card>

        {entry.pass_type === 'inward' ? (
          <Card>
            <Text style={styles.sectionTitle}>Inward details</Text>
            <Row label="PO number" value={entry.po_number ?? '—'} />
            <Row label="Challan number" value={entry.challan_number ?? '—'} />
            {entry.current_gross_kg !== null ? <Row label="Gross weight" value={`${entry.current_gross_kg} kg`} /> : null}
            {entry.net_kg !== null ? <Row label="Net weight" value={`${entry.net_kg} kg`} /> : null}
          </Card>
        ) : null}

        {entry.flow_type ? (
          <Card>
            <Text style={styles.sectionTitle}>{entry.flow_type === 'returnable' ? 'Returnable transfer' : 'Asset transfer'}</Text>
            <Row label="Flow" value={entry.flow_type} />
            <Row label="Leg" value={entry.leg === 'out' ? 'Outbound (OUT)' : 'Inbound (IN)'} />
            <Row label="Effect" value={entry.movement_effect ?? 'Not yet dispatched'} />
            <Text style={styles.hint}>
              {entry.leg === 'out' && !entry.movement_effect
                ? 'This transfer dispatches automatically when this vehicle gates out.'
                : 'This transfer was received when this vehicle gated in.'}
            </Text>
          </Card>
        ) : null}

        {entry.challan_lines.length > 0 ? (
          <Card>
            <Text style={styles.sectionTitle}>Challan lines</Text>
            {entry.challan_lines.map(line => (
              <Row key={line.id} label={line.material} value={`${line.quantity} ${line.uom}`} />
            ))}
          </Card>
        ) : null}

        {entry.material_lines.length > 0 ? (
          <Card>
            <Text style={styles.sectionTitle}>Material lines</Text>
            {entry.material_lines.map(line => (
              <Row key={line.id} label={line.description} value={line.quantity} />
            ))}
          </Card>
        ) : null}

        {entry.weighments.length > 0 ? (
          <Card>
            <Text style={styles.sectionTitle}>Weighments</Text>
            {entry.weighments.map(weighment => (
              <View key={weighment.id} style={styles.historyItem}>
                <View style={styles.historyItemHeader}>
                  <Text style={styles.historyItemTitle}>
                    {weighment.kind === 'gross' ? 'Gross' : 'Tare'} · {weighment.weight} {weighment.unit}
                  </Text>
                  {weighment.is_superseded ? <Badge label="Superseded" tone="warn" /> : null}
                </View>
                <Text style={styles.historyItemMeta}>
                  {weighment.source === 'manual' ? 'Manual entry' : 'Indicator reading'} · {new Date(weighment.captured_at).toLocaleString()}
                </Text>
                {weighment.manual_reason ? <Text style={styles.historyItemMeta}>Reason: {weighment.manual_reason}</Text> : null}
              </View>
            ))}
          </Card>
        ) : null}

        {entry.quality ? (
          <Card>
            <Text style={styles.sectionTitle}>Quality</Text>
            <Row label="Result" value={entry.quality.result} />
            <Row label="Inspected by" value={entry.quality.inspected_by_name ?? '—'} />
            {entry.quality.inspected_at ? <Row label="Inspected at" value={new Date(entry.quality.inspected_at).toLocaleString()} /> : null}
            {entry.quality.remarks ? <Row label="Remarks" value={entry.quality.remarks} /> : null}
          </Card>
        ) : null}

        {entry.grn ? (
          <Card>
            <Text style={styles.sectionTitle}>GRN</Text>
            <Row label="Status" value={entry.grn.status} />
            {entry.grn.erp_grn_number ? <Row label="ERP GRN number" value={entry.grn.erp_grn_number} /> : null}
            {entry.grn.total_rejected_qty > 0 ? <Row label="Rejected qty" value={entry.grn.total_rejected_qty} /> : null}
          </Card>
        ) : null}

        {entry.audit.length > 0 ? (
          <Card>
            <Text style={styles.sectionTitle}>History</Text>
            {entry.audit.map(event => (
              <View key={event.id} style={styles.historyItem}>
                <View style={styles.historyItemHeader}>
                  <Text style={styles.historyItemTitle}>{event.action}</Text>
                  {event.is_manual_override ? <Badge label="Manual" tone="warn" /> : null}
                </View>
                {event.field ? (
                  <Text style={styles.historyItemMeta}>
                    {event.field}: {event.old_value ?? '—'} → {event.new_value ?? '—'}
                  </Text>
                ) : null}
                <Text style={styles.historyItemMeta}>
                  {event.actor_name ?? event.actor_service ?? 'System'} · {new Date(event.created_at).toLocaleString()}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}

        <ErrorText message={error} />
        {canExit ? <PrimaryButton label="Gate out" onPress={handleExit} loading={isExiting} /> : null}
      </ScrollView>
    </StyledSafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f8fa' },
  loading: { padding: 24, color: '#6b7785' },
  content: { padding: 16, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  vehicle: { fontSize: 22, fontWeight: '800', color: '#15263a' },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#15263a', marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  rowLabel: { color: '#6b7785', fontSize: 13 },
  rowValue: { color: '#15263a', fontSize: 13, fontWeight: '600' },
  hint: { color: '#6b7785', fontSize: 12, lineHeight: 17, marginTop: 6 },
  historyItem: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#eef1f4' },
  historyItemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  historyItemTitle: { color: '#15263a', fontSize: 13, fontWeight: '700' },
  historyItemMeta: { color: '#6b7785', fontSize: 12, marginTop: 2 },
});
