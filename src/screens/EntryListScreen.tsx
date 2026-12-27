import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { listEntries } from '../api/entries';
import { listProjects } from '../api/projects';
import { Badge, FieldLabel, Select } from '../components/ui';
import { VehicleEntryOut } from '../types/entries';

const OPEN_STATE_TONE: Record<string, 'neutral' | 'warn' | 'good' | 'crit'> = {
  GATE_IN: 'neutral',
  ON_SITE: 'neutral',
  QUALITY_PENDING: 'crit',
  QUALITY_RESOLVED: 'warn',
  GRN_DRAFT: 'warn',
  GRN_APPROVED: 'warn',
  GATE_OUT: 'good',
  CANCELLED: 'neutral',
};

const EntryRow = React.memo(function EntryRowImpl({ entry, onPress }: { entry: VehicleEntryOut; onPress: () => void }) {
  return (
    <TouchableOpacity accessibilityRole="button" style={styles.row} onPress={onPress}>
      <View style={styles.rowHeader}>
        <Text style={styles.vehicle}>{entry.vehicle_number}</Text>
        <Badge label={entry.display_state ?? entry.pass_state} tone={OPEN_STATE_TONE[entry.pass_state] ?? 'neutral'} />
      </View>
      <Text style={styles.meta}>
        {entry.pass_type === 'inward' ? 'Inward' : 'General'}
        {entry.flow_type ? ` · ${entry.flow_type} (${entry.leg ?? '?'} leg)` : ''}
        {' · '}
        {entry.driver_name}
      </Text>
      <Text style={styles.time}>{new Date(entry.entry_time).toLocaleString()}</Text>
    </TouchableOpacity>
  );
});

export function EntryListScreen({ navigation }: { navigation: any }) {
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['entries', 'list'],
    queryFn: () => listEntries(),
  });
  const { data: projects } = useQuery({ queryKey: ['projects'], queryFn: listProjects });

  const [projectFilter, setProjectFilter] = useState<number | null>(null);

  const projectOptions = useMemo(
    () => (projects ?? []).map(project => ({ value: project.id, label: project.name })),
    [projects],
  );

  const filteredEntries = useMemo(
    () => (projectFilter ? (data ?? []).filter(entry => entry.project_id === projectFilter) : data ?? []),
    [data, projectFilter],
  );

  const keyExtractor = useCallback((item: VehicleEntryOut) => String(item.id), []);
  const renderItem = useCallback(
    ({ item }: { item: VehicleEntryOut }) => (
      <EntryRow entry={item} onPress={() => navigation.navigate('EntryDetail', { entryId: item.id })} />
    ),
    [navigation],
  );

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <View style={styles.filters}>
        <FieldLabel label="Project" />
        <Select
          label="Filter by project"
          value={projectFilter}
          options={projectOptions}
          onChange={setProjectFilter}
          placeholder="All projects"
        />
      </View>
      <FlatList
        data={filteredEntries}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={async () => { await refetch(); }} />}
        ListEmptyComponent={!isLoading ? <Text style={styles.empty}>No passes yet.</Text> : undefined}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={7}
        removeClippedSubviews
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f8fa' },
  filters: { paddingHorizontal: 16, paddingTop: 12 },
  list: { padding: 16 },
  row: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#edf0f3' },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  vehicle: { fontSize: 16, fontWeight: '700', color: '#15263a' },
  meta: { fontSize: 12.5, color: '#526171', marginTop: 4 },
  time: { fontSize: 11.5, color: '#8a97a6', marginTop: 4 },
  empty: { textAlign: 'center', color: '#8a97a6', marginTop: 40 },
});
