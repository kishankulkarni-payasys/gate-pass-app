import React, { useState } from 'react';
// @ts-ignore react-native types require a compatible TypeScript module resolution setting
import { ActivityIndicator, FlatList, Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { launchCamera } from 'react-native-image-picker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CapturedPhoto, listEntries, uploadWeighFramePhoto } from '../api/entries';
import { listWeighbridgeMachines } from '../api/projects';
import { createWeighment, readIndicator } from '../api/weighing';
import { extractErrorMessage } from '../api/client';
import { Badge, ErrorText, FieldLabel, Input, PrimaryButton, Select } from '../components/ui';
import { useToast } from '../components/Toast';
import { ACCENT_DARK, BG, BORDER, BORDER_WIDTH, MUTED, RADIUS, SURFACE, TEXT } from '../components/flat';
import { VehicleEntryOut } from '../types/entries';
import { WeighmentKind, WeightUnit } from '../types/weighing';

const ACTIVE_STATES = new Set(['GATE_IN', 'ON_SITE', 'QUALITY_PENDING', 'QUALITY_RESOLVED', 'GRN_DRAFT', 'GRN_APPROVED']);

function formatKg(weight: number | null): string {
  return weight === null ? 'Not weighed yet' : `${weight.toLocaleString()} kg`;
}

function EntryRow({ entry, onPress }: { entry: VehicleEntryOut; onPress: () => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.rowHeader}>
        <Text style={styles.vehicle}>{entry.vehicle_number}</Text>
        <Badge label={entry.display_state ?? entry.pass_state} tone="neutral" />
      </View>
      <Text style={styles.meta}>{entry.project_name ?? 'No project'}</Text>
      {entry.material_description ? <Text style={styles.meta}>{entry.material_description}</Text> : null}

      <View style={styles.weightRow}>
        <View style={styles.weightBox}>
          <Text style={styles.weightLabel}>Gross (loaded)</Text>
          <Text style={[styles.weightValue, entry.current_gross_kg === null && styles.weightValuePending]}>
            {formatKg(entry.current_gross_kg)}
          </Text>
        </View>
        <View style={styles.weightBox}>
          <Text style={styles.weightLabel}>Tare (empty)</Text>
          <Text style={[styles.weightValue, entry.current_tare_kg === null && styles.weightValuePending]}>
            {formatKg(entry.current_tare_kg)}
          </Text>
        </View>
      </View>

      <PrimaryButton label="⚖️ Weigh this vehicle" onPress={onPress} />
    </View>
  );
}

function CaptureModal({ entry, onClose }: { entry: VehicleEntryOut | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [kind, setKind] = useState<WeighmentKind>('gross');
  const [machineKey, setMachineKey] = useState<string | null>(null);
  const [mode, setMode] = useState<'live' | 'manual'>('live');
  const [weight, setWeight] = useState('');
  const [unit, setUnit] = useState<WeightUnit>('kg');
  const [reason, setReason] = useState('');
  const [supersedeReason, setSupersedeReason] = useState('');
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const visible = entry !== null;

  const { data: machines } = useQuery({ queryKey: ['weighbridge-machines'], queryFn: listWeighbridgeMachines, enabled: visible });
  const readingQuery = useQuery({
    queryKey: ['weighbridge', 'reading'],
    queryFn: readIndicator,
    enabled: visible,
    refetchInterval: visible ? 3000 : false,
  });
  const reading = readingQuery.data;

  const mutation = useMutation({
    mutationFn: (vars: { entryId: number; payload: Parameters<typeof createWeighment>[1] }) =>
      createWeighment(vars.entryId, vars.payload),
  });

  const projectMachines = (machines ?? []).filter(m => m.project_id === entry?.project_id && m.status === 'active');
  const canUseLive = Boolean(reading?.available && reading?.stable);
  // Without a connected indicator there's no way to go live, no matter what `mode` was left at.
  const effectiveMode = reading?.available ? mode : 'manual';
  // Capturing a weight that's already on the pass is a recapture — the backend requires a reason for that too.
  const isRecapture = kind === 'gross' ? entry?.current_gross_kg != null : entry?.current_tare_kg != null;
  const canSubmit = Boolean(
    machineKey &&
      (effectiveMode === 'live' ? canUseLive : weight.trim() && Number(weight) > 0 && reason.trim().length >= 3) &&
      (!isRecapture || supersedeReason.trim().length >= 3) &&
      photo,
  );

  function reset() {
    setKind('gross');
    setMachineKey(null);
    setMode('live');
    setWeight('');
    setUnit('kg');
    setReason('');
    setSupersedeReason('');
    setPhoto(null);
    setPhotoError(null);
    setError(null);
  }

  async function handleTakePhoto() {
    setPhotoError(null);
    const result = await launchCamera({ mediaType: 'photo', saveToPhotos: false, quality: 0.8 });
    if (result.didCancel) return;
    const asset = result.assets?.[0];
    if (result.errorCode || !asset?.uri) {
      setPhotoError('Could not take that photo. Try again.');
      return;
    }
    setPhoto({ uri: asset.uri, type: asset.type ?? 'image/jpeg', fileName: asset.fileName ?? `weigh-${kind}.jpg` });
  }

  async function handleSubmit() {
    if (!canSubmit || !entry || !machineKey || !photo || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const supersede_reason = isRecapture ? supersedeReason.trim() : undefined;
      const weighment =
        effectiveMode === 'live'
          ? await mutation.mutateAsync({
              entryId: entry.id,
              payload: { kind, source: 'indicator', machine_key: machineKey, supersede_reason },
            })
          : await mutation.mutateAsync({
              entryId: entry.id,
              payload: {
                kind,
                source: 'manual',
                weight: Number(weight),
                unit,
                manual_reason: reason.trim(),
                supersede_reason,
                machine_key: machineKey,
              },
            });
      try {
        await uploadWeighFramePhoto(entry.id, photo, weighment.id);
      } catch (photoErr) {
        // The weight is already saved at this point — only the photo attachment failed.
        await queryClient.invalidateQueries({ queryKey: ['weighbridge', 'queue'] });
        const message = `Weight saved, but the photo didn't upload: ${extractErrorMessage(photoErr, 'Try again from the queue.')}`;
        setError(message);
        showToast(message, 'error');
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ['weighbridge', 'queue'] });
      showToast('Weight captured');
      reset();
      onClose();
    } catch (err) {
      const message = extractErrorMessage(err, 'Could not save this weight. Try again.');
      setError(message);
      showToast(message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView>
        <View style={styles.screen}>
          <ScrollView contentContainerStyle={styles.modalContent}>
          <Text style={styles.title}>Weigh vehicle</Text>
          <Text style={styles.subtitle}>
            {entry?.vehicle_number} · {entry?.project_name ?? 'No project'}
          </Text>

          <FieldLabel label="What are you weighing?" />
          <View style={styles.segmented}>
            <TouchableOpacity
              accessibilityRole="button"
              style={[styles.segment, kind === 'gross' && styles.segmentActive]}
              onPress={() => setKind('gross')}
            >
              <Text style={[styles.segmentText, kind === 'gross' && styles.segmentTextActive]}>Gross (loaded)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              style={[styles.segment, kind === 'tare' && styles.segmentActive]}
              onPress={() => setKind('tare')}
            >
              <Text style={[styles.segmentText, kind === 'tare' && styles.segmentTextActive]}>Tare (empty)</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.hint}>
            {kind === 'gross'
              ? 'Gross weight is the vehicle fully loaded — capture this right after the vehicle gates in.'
              : 'Tare weight is the vehicle empty — capture this before the vehicle gates out.'}
          </Text>

          <FieldLabel label="Weighbridge machine" />
          <Select
            label="Select machine"
            placeholder="Choose a machine"
            value={machineKey}
            options={projectMachines.map(machine => ({ value: machine.machine_key, label: machine.machine_name }))}
            onChange={setMachineKey}
          />

          <FieldLabel label="Reading" />
          <View style={styles.readingCard}>
            {readingQuery.isLoading ? (
              <ActivityIndicator color={ACCENT_DARK.primary} />
            ) : reading?.available ? (
              <>
                <Text style={styles.readingValue}>{reading.weight_kg?.toLocaleString()} kg</Text>
                <Badge label={reading.stable ? 'stable' : 'settling…'} tone={reading.stable ? 'good' : 'warn'} />
              </>
            ) : (
              <Text style={styles.readingUnavailable}>No weighbridge indicator connected.</Text>
            )}
          </View>

          {reading?.available ? (
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.modeLink}
              onPress={() => setMode(mode === 'live' ? 'manual' : 'live')}
            >
              <Text style={styles.modeLinkText}>
                {mode === 'live' ? 'Enter the weight manually instead' : 'Use the live reading instead'}
              </Text>
            </TouchableOpacity>
          ) : null}

          {mode === 'manual' || !reading?.available ? (
            <>
              <FieldLabel label="Weight" />
              <Input value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="e.g. 12500" />

              <FieldLabel label="Unit" />
              <View style={styles.segmented}>
                {(['kg', 'ton'] as WeightUnit[]).map(value => (
                  <TouchableOpacity
                    key={value}
                    accessibilityRole="button"
                    style={[styles.segment, unit === value && styles.segmentActive]}
                    onPress={() => setUnit(value)}
                  >
                    <Text style={[styles.segmentText, unit === value && styles.segmentTextActive]}>
                      {value === 'kg' ? 'Kilograms' : 'Tons'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <FieldLabel label="Why are you entering this manually?" />
              <Input value={reason} onChangeText={setReason} placeholder="e.g. Indicator is offline" />
            </>
          ) : null}

          {isRecapture ? (
            <>
              <FieldLabel label="Why are you recapturing this?" />
              <Text style={styles.hint}>
                This vehicle already has a {kind === 'gross' ? 'gross' : 'tare'} weight on record — tell us why
                you're replacing it so there's an audit trail.
              </Text>
              <Input
                value={supersedeReason}
                onChangeText={setSupersedeReason}
                placeholder="e.g. First reading was mistaken"
              />
            </>
          ) : null}

          <FieldLabel label="Photo of the weighing" />
          <Text style={styles.hint}>
            Take a photo of the vehicle on the weighbridge{reading?.available ? ' or the indicator display' : ''} —
            this is kept as proof of the {kind === 'gross' ? 'gross' : 'tare'} weight.
          </Text>
          {photo ? (
            <View style={styles.photoRow}>
              <Image source={{ uri: photo.uri }} style={styles.photoThumb} />
              <TouchableOpacity accessibilityRole="button" style={styles.modeLink} onPress={handleTakePhoto}>
                <Text style={styles.modeLinkText}>Retake photo</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <PrimaryButton label="📷 Take a photo" onPress={handleTakePhoto} />
          )}
          <ErrorText message={photoError} />

          <ErrorText message={error} />
          <PrimaryButton
            label={effectiveMode === 'live' ? 'Capture this reading' : 'Save weight'}
            onPress={handleSubmit}
            disabled={!canSubmit}
            loading={isSubmitting}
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
        </View>
      </SafeAreaView>
    </Modal>
  );
}

export function WeighbridgeScreen() {
  const [capturing, setCapturing] = useState<VehicleEntryOut | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['weighbridge', 'queue'],
    queryFn: () => listEntries({ pass_type: 'inward' }),
  });

  const queue = (data ?? []).filter(entry => ACTIVE_STATES.has(entry.pass_state));

  return (
    <SafeAreaView>
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.title}>Weighbridge</Text>
        </View>
        <FlatList
          data={queue}
          keyExtractor={(item: VehicleEntryOut): string => String(item.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={!isLoading ? <Text style={styles.empty}>No vehicles waiting to be weighed.</Text> : undefined}
          renderItem={({ item }: { item: VehicleEntryOut }) => <EntryRow entry={item} onPress={() => setCapturing(item)} />}
        />
        <CaptureModal entry={capturing} onClose={() => setCapturing(null)} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  header: { paddingHorizontal: 16, paddingTop: 12 },
  title: { fontSize: 22, fontWeight: '700', color: TEXT },
  list: { padding: 16, paddingTop: 10 },
  empty: { textAlign: 'center', color: MUTED, marginTop: 40 },

  card: { backgroundColor: SURFACE, borderRadius: RADIUS, borderWidth: BORDER_WIDTH, borderColor: BORDER, padding: 16, marginBottom: 14 },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  vehicle: { fontSize: 18, fontWeight: '800', color: TEXT },
  meta: { fontSize: 12.5, color: MUTED, marginTop: 4 },

  weightRow: { flexDirection: 'row', gap: 10, marginTop: 12, marginBottom: 12 },
  weightBox: { flex: 1, backgroundColor: BG, borderRadius: RADIUS, padding: 10 },
  weightLabel: { fontSize: 11.5, color: MUTED, fontWeight: '700' },
  weightValue: { fontSize: 15, color: TEXT, fontWeight: '800', marginTop: 2 },
  weightValuePending: { color: MUTED, fontWeight: '600' },

  modalContent: { padding: 16, paddingBottom: 40 },
  subtitle: { fontSize: 14, color: MUTED, fontWeight: '600', marginTop: 2, marginBottom: 4 },

  segmented: { flexDirection: 'row', backgroundColor: SURFACE, borderRadius: RADIUS, borderWidth: BORDER_WIDTH, borderColor: BORDER, padding: 3 },
  segment: { flex: 1, paddingVertical: 9, borderRadius: RADIUS - 4, alignItems: 'center' },
  segmentActive: { backgroundColor: ACCENT_DARK.primary },
  segmentText: { color: MUTED, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  segmentTextActive: { color: '#fff', fontWeight: '700' },
  hint: { color: MUTED, fontSize: 12, lineHeight: 17, marginTop: 6, marginBottom: 6, fontWeight: '500' },

  readingCard: {
    backgroundColor: SURFACE,
    borderRadius: RADIUS,
    borderWidth: BORDER_WIDTH,
    borderColor: BORDER,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  readingValue: { fontSize: 32, fontWeight: '900', color: TEXT },
  readingUnavailable: { fontSize: 13.5, color: MUTED, fontWeight: '600', textAlign: 'center' },
  modeLink: { alignItems: 'center', marginTop: 10 },
  modeLinkText: { color: ACCENT_DARK.primary, fontSize: 13, fontWeight: '700' },

  photoRow: { alignItems: 'center', gap: 8, marginBottom: 4 },
  photoThumb: { width: '100%', height: 180, borderRadius: RADIUS, borderWidth: BORDER_WIDTH, borderColor: BORDER },

  cancelLink: { alignItems: 'center', marginTop: 14 },
  cancelLinkText: { color: MUTED, fontSize: 13, fontWeight: '600' },
});
