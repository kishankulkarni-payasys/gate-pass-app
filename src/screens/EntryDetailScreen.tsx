import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { exitEntry, getEntry } from '../api/entries';
import { Badge, Card, ErrorText, PrimaryButton } from '../components/ui';
import { extractErrorMessage } from '../api/client';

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
      navigation.goBack();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not gate this pass out. Try again.'));
    } finally {
      setIsExiting(false);
    }
  }

  if (isLoading || !entry) {
    return (
      <SafeAreaView style={styles.screen}>
        <Text style={styles.loading}>Loading...</Text>
      </SafeAreaView>
    );
  }

  const canExit = entry.exit_time === null;

  return (
    <SafeAreaView style={styles.screen}>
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
            <Text style={styles.sectionTitle}>Flow 2/3 transfer</Text>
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

        <ErrorText message={error} />
        {canExit ? <PrimaryButton label="Gate out" onPress={handleExit} loading={isExiting} /> : null}
      </ScrollView>
    </SafeAreaView>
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
});
