import React, { useEffect, useState } from 'react';
// @ts-ignore React Native types are present but this project's moduleResolution cannot resolve them.
import { FlatList, Modal, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createAsset, listAssetRegister, listReturnableRegister, openReturnable } from '../api/gatepass';
import { listProjects } from '../api/projects';
import { listItemGroups, listItems } from '../api/itemCatalog';
import { Badge, Card, ErrorText, FieldLabel, Input, MultiSelect, PrimaryButton, Select } from '../components/ui';
import { useToast } from '../components/Toast';
import { extractErrorMessage } from '../api/client';
import { AssetRegisterOut, ReturnableRegisterOut } from '../types/gatepass';
import { itemLabel } from '../types/itemCatalog';

// Shared by both "new" modals: item group -> item picker, composed into the single free-text
// `item` string the register endpoints still take (see Backend/app/register_service.py).
function useItemPicker() {
  const [itemGroupId, setItemGroupId] = useState<number | null>(null);
  const [itemId, setItemId] = useState<number | null>(null);

  const itemGroupsQuery = useQuery({ queryKey: ['item-groups'], queryFn: listItemGroups });
  const itemsQuery = useQuery({
    queryKey: ['items', itemGroupId],
    queryFn: () => listItems(itemGroupId as number),
    enabled: itemGroupId != null,
  });

  // Picking a different group invalidates whatever item was selected from the old one.
  useEffect(() => {
    setItemId(null);
  }, [itemGroupId]);

  const selectedGroup = itemGroupsQuery.data?.find(group => group.id === itemGroupId);
  const selectedItem = itemsQuery.data?.find(item => item.id === itemId);
  const itemText =
    selectedGroup && selectedItem ? `${selectedGroup.description} — ${itemLabel(selectedItem)}` : null;

  function reset() {
    setItemGroupId(null);
    setItemId(null);
  }

  return {
    itemGroupId,
    setItemGroupId,
    itemId,
    setItemId,
    itemGroupsQuery,
    itemsQuery,
    itemText,
    reset,
  };
}

function ItemPickerFields({ picker }: { picker: ReturnType<typeof useItemPicker> }) {
  return (
    <>
      <Select
        label="Item group"
        value={picker.itemGroupId}
        onChange={picker.setItemGroupId}
        options={(picker.itemGroupsQuery.data ?? []).map(group => ({ value: group.id, label: group.description }))}
        placeholder={picker.itemGroupsQuery.isLoading ? 'Loading item groups…' : 'Choose an item group'}
      />
      <ErrorText
        message={picker.itemGroupsQuery.isError ? extractErrorMessage(picker.itemGroupsQuery.error, 'Could not load item groups.') : null}
      />

      {picker.itemGroupId != null ? (
        <>
          <Select
            label="Item"
            value={picker.itemId}
            onChange={picker.setItemId}
            options={(picker.itemsQuery.data ?? []).map(item => ({ value: item.id, label: itemLabel(item) }))}
            placeholder={picker.itemsQuery.isLoading ? 'Loading items…' : 'Choose an item'}
          />
          <ErrorText
            message={picker.itemsQuery.isError ? extractErrorMessage(picker.itemsQuery.error, 'Could not load items.') : null}
          />
        </>
      ) : null}
    </>
  );
}

function MultiItemPickerFields({
  picker,
  selectedItemIds,
  onChange,
  onGroupChange,
}: {
  picker: ReturnType<typeof useItemPicker>;
  selectedItemIds: number[];
  onChange: (ids: number[]) => void;
  onGroupChange: (id: number | null) => void;
}) {
  return (
    <>
      <FieldLabel label="Item group" />
      <Select
        label="Item group"
        value={picker.itemGroupId}
        onChange={onGroupChange}
        options={(picker.itemGroupsQuery.data ?? []).map(group => ({ value: group.id, label: group.description }))}
        placeholder={picker.itemGroupsQuery.isLoading ? 'Loading item groups…' : 'Choose an item group'}
      />
      <ErrorText
        message={picker.itemGroupsQuery.isError ? extractErrorMessage(picker.itemGroupsQuery.error, 'Could not load item groups.') : null}
      />

      {picker.itemGroupId != null ? (
        <>
          <FieldLabel label="Items" />
          <MultiSelect
            label="Select items"
            values={selectedItemIds}
            options={(picker.itemsQuery.data ?? []).map(item => ({ value: item.id, label: itemLabel(item) }))}
            onChange={onChange}
            placeholder={picker.itemsQuery.isLoading ? 'Loading items…' : 'Choose one or more items'}
          />
          <ErrorText
            message={picker.itemsQuery.isError ? extractErrorMessage(picker.itemsQuery.error, 'Could not load items.') : null}
          />
        </>
      ) : null}
    </>
  );
}

type RegisterTab = 'assets' | 'returnables';

function AssetRow({ asset }: { asset: AssetRegisterOut }) {
  return (
    <Card>
      <View style={styles.rowHeader}>
        <Text style={styles.code}>{asset.code}</Text>
        <Badge label={asset.status} tone={asset.status === 'HELD' ? 'good' : 'warn'} />
      </View>
      <Text style={styles.meta}>{asset.item}</Text>
      <Text style={styles.meta}>
        current project {asset.current_project_id}
        {asset.on_loan_to_project_id ? ` · on loan to ${asset.on_loan_to_project_id}` : ''}
      </Text>
    </Card>
  );
}

function ReturnableRow({ lot }: { lot: ReturnableRegisterOut }) {
  return (
    <Card>
      <View style={styles.rowHeader}>
        <Text style={styles.code}>{lot.code}</Text>
        <Badge label={lot.status} tone={lot.status === 'OPEN' ? 'warn' : 'good'} />
      </View>
      <Text style={styles.meta}>{lot.item}</Text>
      <Text style={styles.meta}>
        issued {lot.issued_qty} · returned {lot.returned_qty} · outstanding {lot.outstanding_qty}
      </Text>
      {lot.holdings.map(holding => (
        <Text key={holding.node_project_id} style={styles.holding}>
          project {holding.node_project_id}: {holding.qty_held} held
        </Text>
      ))}
    </Card>
  );
}

function NewAssetModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { data: projects } = useQuery({ queryKey: ['projects'], queryFn: listProjects });
  const mutation = useMutation({ mutationFn: createAsset });
  const picker = useItemPicker();
  const [selectedItemIds, setSelectedItemIds] = useState<number[]>([]);
  const [ownerProjectId, setOwnerProjectId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedGroup = picker.itemGroupsQuery.data?.find(group => group.id === picker.itemGroupId);
  const selectedItems = selectedGroup
    ? (picker.itemsQuery.data ?? [])
        .filter(item => selectedItemIds.includes(item.id))
        .map(item => ({
          id: item.id,
          item: `${selectedGroup.description} — ${itemLabel(item)}`,
        }))
    : [];
  const canSubmit = selectedItems.length > 0 && ownerProjectId !== null;

  async function handleSubmit() {
    if (!canSubmit || ownerProjectId === null) return;
    setError(null);
    const createdItemIds: number[] = [];
    try {
      for (const item of selectedItems) {
        await mutation.mutateAsync({ item: item.item, owner_project_id: ownerProjectId });
        createdItemIds.push(item.id);
      }
      await queryClient.invalidateQueries({ queryKey: ['registers', 'assets'] });
      showToast(selectedItems.length > 1 ? `${selectedItems.length} assets created` : 'Asset created');
      picker.reset();
      setSelectedItemIds([]);
      onClose();
    } catch (err) {
      if (createdItemIds.length > 0) {
        setSelectedItemIds(ids => ids.filter(id => !createdItemIds.includes(id)));
        await queryClient.invalidateQueries({ queryKey: ['registers', 'assets'] });
        const message = `Created ${createdItemIds.length} of ${selectedItems.length} assets. The remaining items are still selected. ${extractErrorMessage(err, 'Could not create the next asset.')}`;
        setError(message);
        showToast(message, 'error');
      } else {
        const message = extractErrorMessage(err, 'Could not create these assets. Try again.');
        setError(message);
        showToast(message, 'error');
      }
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.screen}>
        <View style={styles.screen}>
          <ScrollView contentContainerStyle={styles.modalContent}>
          <Text style={styles.title}>New asset</Text>

          <MultiItemPickerFields
            picker={picker}
            selectedItemIds={selectedItemIds}
            onChange={setSelectedItemIds}
            onGroupChange={id => {
              picker.setItemGroupId(id);
              setSelectedItemIds([]);
            }}
          />

          <FieldLabel label="Owner project" />
          <Select
            label="Owner project"
            value={ownerProjectId}
            options={(projects ?? []).map(project => ({ value: project.id, label: project.name }))}
            onChange={setOwnerProjectId}
            placeholder="Choose a project"
          />

          <ErrorText message={error} />
          <PrimaryButton label="Create asset" onPress={handleSubmit} disabled={!canSubmit} loading={mutation.isPending} />
          <TouchableOpacity accessibilityRole="button" style={styles.cancelLink} onPress={onClose}>
            <Text style={styles.cancelLinkText}>Cancel</Text>
          </TouchableOpacity>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function NewReturnableModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { data: projects } = useQuery({ queryKey: ['projects'], queryFn: listProjects });
  const mutation = useMutation({ mutationFn: openReturnable });
  const picker = useItemPicker();
  const [issuedQty, setIssuedQty] = useState('1');
  const [ownerProjectId, setOwnerProjectId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = Boolean(picker.itemText && Number(issuedQty) > 0 && ownerProjectId);

  async function handleSubmit() {
    if (!canSubmit || !ownerProjectId || !picker.itemText) return;
    setError(null);
    try {
      await mutation.mutateAsync({ item: picker.itemText, owner_project_id: ownerProjectId, issued_qty: Number(issuedQty) });
      await queryClient.invalidateQueries({ queryKey: ['registers', 'returnables'] });
      showToast('Returnable lot opened');
      picker.reset();
      setIssuedQty('1');
      onClose();
    } catch (err) {
      const message = extractErrorMessage(err, 'Could not open this returnable lot. Try again.');
      setError(message);
      showToast(message, 'error');
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.screen}>
        <View style={styles.screen}>
          <ScrollView contentContainerStyle={styles.modalContent}>
            <Text style={styles.title}>Open returnable lot</Text>

            <ItemPickerFields picker={picker} />

            <FieldLabel label="Issued quantity" />
            <Input value={issuedQty} onChangeText={setIssuedQty} keyboardType="decimal-pad" />

            <FieldLabel label="Owner project" />
            <Select
              label="Owner project"
              value={ownerProjectId}
              options={(projects ?? []).map(project => ({ value: project.id, label: project.name }))}
              onChange={setOwnerProjectId}
              placeholder="Choose a project"
            />

            <ErrorText message={error} />
            <PrimaryButton label="Open lot" onPress={handleSubmit} disabled={!canSubmit} loading={mutation.isPending} />
            <TouchableOpacity accessibilityRole="button" style={styles.cancelLink} onPress={onClose}>
              <Text style={styles.cancelLinkText}>Cancel</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

export function RegistersScreen() {
  const [tab, setTab] = useState<RegisterTab>('assets');
  const [isCreating, setIsCreating] = useState(false);

  const assetsQuery = useQuery({ queryKey: ['registers', 'assets'], queryFn: listAssetRegister, enabled: tab === 'assets' });
  const returnablesQuery = useQuery({
    queryKey: ['registers', 'returnables'],
    queryFn: listReturnableRegister,
    enabled: tab === 'returnables',
  });

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>Registers</Text>
        <PrimaryButton label={tab === 'assets' ? 'New asset' : 'Open lot'} onPress={() => setIsCreating(true)} />
      </View>

      <View style={styles.segmented}>
        {(['assets', 'returnables'] as RegisterTab[]).map(value => (
          <TouchableOpacity
            key={value}
            accessibilityRole="button"
            style={[styles.segment, tab === value && styles.segmentActive]}
            onPress={() => setTab(value)}
          >
            <Text style={[styles.segmentText, tab === value && styles.segmentTextActive]}>
              {value === 'assets' ? 'Assets' : 'Returnables'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'assets' ? (
        <FlatList<AssetRegisterOut>
          data={assetsQuery.data ?? []}
          keyExtractor={(item: AssetRegisterOut) => String(item.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={!assetsQuery.isLoading ? <Text style={styles.empty}>No assets yet.</Text> : undefined}
          renderItem={({ item }: { item: AssetRegisterOut }) => <AssetRow asset={item} />}
        />
      ) : (
        <FlatList<ReturnableRegisterOut>
          data={returnablesQuery.data ?? []}
          keyExtractor={(item: ReturnableRegisterOut) => String(item.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={!returnablesQuery.isLoading ? <Text style={styles.empty}>No returnable lots yet.</Text> : undefined}
          renderItem={({ item }: { item: ReturnableRegisterOut }) => <ReturnableRow lot={item} />}
        />
      )}

      <NewAssetModal visible={isCreating && tab === 'assets'} onClose={() => setIsCreating(false)} />
      <NewReturnableModal visible={isCreating && tab === 'returnables'} onClose={() => setIsCreating(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f8fa' },
  header: { paddingHorizontal: 16, paddingTop: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: '#15263a' },
  segmented: { flexDirection: 'row', backgroundColor: '#eef1f4', borderRadius: 10, padding: 3, marginHorizontal: 16, marginTop: 12 },
  segment: { flex: 1, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  segmentActive: { backgroundColor: '#fff' },
  segmentText: { color: '#526171', fontSize: 13, fontWeight: '600' },
  segmentTextActive: { color: '#1d3a6e' },
  list: { padding: 16, paddingTop: 10 },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 15, fontWeight: '700', color: '#15263a' },
  meta: { fontSize: 12.5, color: '#526171', marginTop: 4 },
  holding: { fontSize: 12, color: '#8a97a6', marginTop: 2 },
  empty: { textAlign: 'center', color: '#8a97a6', marginTop: 40 },
  modalContent: { padding: 16, paddingBottom: 40 },
  cancelLink: { alignItems: 'center', marginTop: 14 },
  cancelLinkText: { color: '#6b7785', fontSize: 13, fontWeight: '600' },
});
