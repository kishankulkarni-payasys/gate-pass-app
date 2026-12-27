import React, { useState } from 'react';
// @ts-expect-error React Native's generated declarations require bundler-aware module resolution.
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { launchCamera } from 'react-native-image-picker';
import { useQuery } from '@tanstack/react-query';
import { createEntry } from '../api/entries';
import { getGateInConfig, scanDocument } from '../api/gateIn';
import { listProjects, listWeighbridgeMachines } from '../api/projects';
import { listItemGroups, listItems } from '../api/itemCatalog';
import { ErrorText, FieldLabel, Input, PrimaryButton, Select } from '../components/ui';
import { useToast } from '../components/Toast';
import { ACCENT_DARK, BG, BORDER, BORDER_WIDTH, MUTED, RADIUS, SURFACE, TEXT } from '../components/flat';
import { extractErrorMessage } from '../api/client';
import { PassType } from '../types/entries';
import { OcrDocType } from '../types/gateIn';
import { itemLabel } from '../types/itemCatalog';

const SCAN_NO_PHOTO_DETAIL = 'Could not read that photo. Try again.';
const SCAN_NOT_FOUND_DETAIL = (label: string) => `Could not read a ${label} from that photo. Enter it manually.`;

const PASS_TYPES: { value: PassType; label: string }[] = [
  { value: 'general', label: 'General (Transferable / Returnable)' },
  { value: 'inward', label: 'Consumable (Inward, PO/challan)' },
];

export function NewEntryScreen({ navigation }: { navigation: any }) {
  const { showToast } = useToast();
  const { data: projects } = useQuery({ queryKey: ['projects'], queryFn: listProjects });
  const { data: machines } = useQuery({ queryKey: ['weighbridge-machines'], queryFn: listWeighbridgeMachines });
  const { data: gateInConfig } = useQuery({ queryKey: ['gate-in', 'config'], queryFn: getGateInConfig });

  const [passType, setPassType] = useState<PassType>('general');
  const [itemGroupId, setItemGroupId] = useState<number | null>(null);
  const [itemId, setItemId] = useState<number | null>(null);
  const [materialQuantity, setMaterialQuantity] = useState('');
  const [projectId, setProjectId] = useState<number | null>(null);
  const [machineKey, setMachineKey] = useState<string | null>(null);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');

  const { data: itemGroups, isError: itemGroupsError, error: itemGroupsErrorDetail } = useQuery({
    queryKey: ['item-groups'],
    queryFn: listItemGroups,
    enabled: passType === 'general',
  });
  const { data: items, isError: itemsError, error: itemsErrorDetail } = useQuery({
    queryKey: ['items', itemGroupId],
    queryFn: () => listItems(itemGroupId as number),
    enabled: passType === 'general' && itemGroupId !== null,
  });
  const selectedItem = items?.find(item => item.id === itemId);

  // Inward-only
  const [poNumber, setPoNumber] = useState('');
  const [challanNumber, setChallanNumber] = useState('');
  const [material, setMaterial] = useState('');
  const [quantity, setQuantity] = useState('');
  const [uom, setUom] = useState('');

  // General-only (v3 Flow 2/3 linkage - see Backend/app/pass_creation.py::_link_movement)
  const [showTransferDoc, setShowTransferDoc] = useState(false);
  const [transferDocNo, setTransferDocNo] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [scanning, setScanning] = useState<OcrDocType | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const projectMachines = (machines ?? []).filter(m => m.project_id === projectId);

  async function handleScan(docType: Extract<OcrDocType, 'po' | 'challan'>) {
    if (scanning) return;
    setScanError(null);
    const result = await launchCamera({ mediaType: 'photo', saveToPhotos: false, quality: 0.8 });
    if (result.didCancel) return;
    const asset = result.assets?.[0];
    if (result.errorCode || !asset?.uri) {
      setScanError(SCAN_NO_PHOTO_DETAIL);
      return;
    }
    setScanning(docType);
    try {
      const scan = await scanDocument(
        { uri: asset.uri, type: asset.type ?? 'image/jpeg', fileName: asset.fileName ?? `${docType}.jpg` },
        docType,
      );
      // The PO scan often also reads the challan off the same document; take whichever fields came back.
      if (scan.po_number) setPoNumber(scan.po_number);
      if (scan.challan_number) setChallanNumber(scan.challan_number);
      const label = docType === 'po' ? 'PO number' : 'challan number';
      const found = docType === 'po' ? scan.po_number : scan.challan_number;
      if (!found) setScanError(SCAN_NOT_FOUND_DETAIL(label));
    } catch (err) {
      setScanError(extractErrorMessage(err, SCAN_NO_PHOTO_DETAIL));
    } finally {
      setScanning(null);
    }
  }

  const canSubmit = Boolean(
    projectId &&
      (passType === 'inward' ? machineKey : true) &&
      vehicleNumber.trim() &&
      driverName.trim() &&
      (passType !== 'general' ||
        (!itemGroupId && !itemId && !materialQuantity.trim()) ||
        (itemGroupId !== null && selectedItem && Number(materialQuantity) > 0)) &&
      (passType === 'general' ||
        (poNumber.trim() && challanNumber.trim() && material.trim() && quantity.trim() && uom.trim())),
  );

  async function handleSubmit() {
    if (!canSubmit || !projectId || (passType === 'inward' && !machineKey) || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const entry = await createEntry({
        vehicle_number: vehicleNumber.trim(),
        project_id: projectId,
        // A general pass never weighs, so it can skip the weighbridge-machine credential
        // entirely — the backend resolves its project straight from project_id instead
        // (see Backend/app/pass_creation.py::_resolve_project_directly).
        machine_key: passType === 'inward' ? machineKey : null,
        driver_name: driverName.trim(),
        driver_phone: driverPhone.trim() || null,
        pass_type: passType,
        ...(passType === 'inward'
          ? {
              po_number: poNumber.trim(),
              challan_number: challanNumber.trim(),
              challan_lines: [{ material: material.trim(), quantity: Number(quantity), uom: uom.trim() }],
            }
          : {
              transfer_doc_no: showTransferDoc && transferDocNo.trim() ? transferDocNo.trim() : null,
              ...(itemGroupId !== null && selectedItem && Number(materialQuantity) > 0
                ? {
                    material_lines: [{
                      item_group_id: itemGroupId,
                      description: itemLabel(selectedItem),
                      quantity: Number(materialQuantity),
                    }],
                  }
                : {}),
            }),
      });
      showToast('Pass created');
      navigation.replace('EntryDetail', { entryId: entry.id });
    } catch (err) {
      const message = extractErrorMessage(err, 'Could not create this pass. Try again.');
      setError(message);
      showToast(message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SafeAreaView {...({ style: styles.safeArea } as any)}>
      <View style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>New gate-in</Text>

        <FieldLabel label="Pass type" />
        <View style={styles.segmented}>
          {PASS_TYPES.map(option => (
            <TouchableOpacity
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected: passType === option.value }}
              style={[styles.segment, passType === option.value && styles.segmentActive]}
              onPress={() => setPassType(option.value)}
            >
              <Text style={[styles.segmentText, passType === option.value && styles.segmentTextActive]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <FieldLabel label="Project" />
        <Select
          label="Select project"
          placeholder="Choose a project"
          value={projectId}
          options={(projects ?? []).map(project => ({ value: project.id, label: project.name }))}
          onChange={id => {
            setProjectId(id);
            setMachineKey(null);
          }}
        />

        {projectId && passType === 'inward' ? (
          <>
            <FieldLabel label="Weighbridge machine" />
            <View style={styles.chipRow}>
              {projectMachines.map(machine => (
                <TouchableOpacity
                  key={machine.id}
                  accessibilityRole="button"
                  style={[styles.chip, machineKey === machine.machine_key && styles.chipActive]}
                  onPress={() => setMachineKey(machine.machine_key)}
                >
                  <Text style={[styles.chipText, machineKey === machine.machine_key && styles.chipTextActive]}>
                    {machine.machine_name}
                  </Text>
                </TouchableOpacity>
              ))}
              {projectMachines.length === 0 ? <Text style={styles.hint}>No machines for this project.</Text> : null}
            </View>
          </>
        ) : null}

        <FieldLabel label="Vehicle number" />
        <Input value={vehicleNumber} onChangeText={setVehicleNumber} autoCapitalize="characters" placeholder="MH12AB1234" />

        <FieldLabel label="Driver name" />
        <Input value={driverName} onChangeText={setDriverName} placeholder="Driver's name" />

        <FieldLabel label="Driver phone (optional)" />
        <Input value={driverPhone} onChangeText={setDriverPhone} keyboardType="phone-pad" placeholder="10-digit number" />

        {passType === 'inward' ? (
          <>
            {gateInConfig?.ocr_enabled ? (
              <View style={styles.scanRow}>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.scanButton}
                  onPress={() => handleScan('po')}
                  disabled={scanning !== null}
                >
                  {scanning === 'po' ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.scanButtonText}>📷 Scan PO</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.scanButton}
                  onPress={() => handleScan('challan')}
                  disabled={scanning !== null}
                >
                  {scanning === 'challan' ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.scanButtonText}>📷 Scan challan</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : null}
            <ErrorText message={scanError} />

            <FieldLabel label="PO number" />
            <Input value={poNumber} onChangeText={setPoNumber} autoCapitalize="characters" placeholder="PO-00123" />
            <FieldLabel label="Challan number" />
            <Input value={challanNumber} onChangeText={setChallanNumber} autoCapitalize="characters" placeholder="CH-00123" />
            <FieldLabel label="Material" />
            <Input value={material} onChangeText={setMaterial} placeholder="e.g. Cement" />
            <FieldLabel label="Quantity" />
            <Input value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" placeholder="e.g. 10" />
            <FieldLabel label="UOM" />
            <Input value={uom} onChangeText={setUom} placeholder="e.g. bag" />
          </>
        ) : (
          <>
            <Text style={styles.sectionLabel}>Material details (optional)</Text>
            <FieldLabel label="Item group" />
            <Select
              label="Item group"
              value={itemGroupId}
              options={(itemGroups ?? []).map(group => ({ value: group.id, label: group.description }))}
              onChange={id => {
                setItemGroupId(id);
                setItemId(null);
              }}
              placeholder="Choose an item group"
            />
            <ErrorText
              message={itemGroupsError ? extractErrorMessage(itemGroupsErrorDetail, 'Could not load item groups.') : null}
            />

            {itemGroupId !== null ? (
              <>
                <FieldLabel label="Item" />
                <Select
                  label="Item"
                  value={itemId}
                  options={(items ?? []).map(item => ({ value: item.id, label: itemLabel(item) }))}
                  onChange={setItemId}
                  placeholder="Choose an item"
                />
                <ErrorText message={itemsError ? extractErrorMessage(itemsErrorDetail, 'Could not load items.') : null} />
                <FieldLabel label="Quantity" />
                <Input
                  value={materialQuantity}
                  onChangeText={setMaterialQuantity}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 10"
                />
              </>
            ) : null}

            <TouchableOpacity
              accessibilityRole="button"
              style={styles.collapsedRow}
              onPress={() => setShowTransferDoc(v => !v)}
            >
              <Text style={styles.collapsedText}>Carrying a transferable asset or returnable? (optional)</Text>
              <Text style={styles.chevron}>{showTransferDoc ? '⌃' : '⌄'}</Text>
            </TouchableOpacity>
          </>
        )}

        {passType === 'general' && showTransferDoc ? (
          <View style={styles.transferBox}>
            <Text style={styles.hint}>
              If store in-charge has already drafted and approved a transferable-asset or returnable movement
              for this vehicle (outbound), or another site has dispatched one to you (inbound), enter the
              transfer doc number here. An arriving (IN) movement is confirmed received the moment you gate
              this vehicle in; an outbound (OUT) movement is only dispatched when this vehicle later gates out.
            </Text>
            <FieldLabel label="Transfer doc number" />
            <Input
              value={transferDocNo}
              onChangeText={setTransferDocNo}
              autoCapitalize="characters"
              placeholder="STN-2026-00042"
            />
          </View>
        ) : null}

        <ErrorText message={error} />
        <PrimaryButton label="Create pass" onPress={handleSubmit} disabled={!canSubmit} loading={isSubmitting} />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1, backgroundColor: BG },
  content: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '700', color: TEXT, marginBottom: 4 },
  sectionLabel: { color: TEXT, fontSize: 15, fontWeight: '700', marginTop: 16 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: SURFACE,
    borderRadius: RADIUS,
    borderWidth: BORDER_WIDTH,
    borderColor: BORDER,
    padding: 3,
  },
  segment: { flex: 1, paddingVertical: 9, paddingHorizontal: 10, borderRadius: RADIUS - 4, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: ACCENT_DARK.primary },
  segmentText: { color: MUTED, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  segmentTextActive: { color: '#fff', fontWeight: '700' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  scanRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  scanButton: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS,
    backgroundColor: ACCENT_DARK.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanButtonText: { color: '#fff', fontSize: 13.5, fontWeight: '600' },
  chip: {
    borderWidth: BORDER_WIDTH,
    borderColor: BORDER,
    backgroundColor: SURFACE,
    borderRadius: RADIUS,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  chipActive: { backgroundColor: ACCENT_DARK.primary, borderColor: ACCENT_DARK.primary },
  chipText: { color: MUTED, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#fff', fontWeight: '700' },
  hint: { color: MUTED, fontSize: 12, lineHeight: 17, marginTop: 4, marginBottom: 6, fontWeight: '500' },
  collapsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: BORDER_WIDTH,
    borderColor: BORDER,
    borderRadius: RADIUS,
    backgroundColor: SURFACE,
  },
  collapsedText: { color: TEXT, fontSize: 13, fontWeight: '600' },
  chevron: { color: ACCENT_DARK.primary, fontSize: 16, fontWeight: '700' },
  transferBox: {
    backgroundColor: SURFACE,
    borderRadius: RADIUS,
    borderWidth: BORDER_WIDTH,
    borderColor: BORDER,
    padding: 14,
    marginTop: 10,
  },
});
