import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import { ACCENT, ACCENT_DARK, BG, BORDER, BORDER_WIDTH, BUTTON_RADIUS, MUTED, RADIUS, SURFACE, TEXT, TRANSITION_MS } from './flat';

// Tracks the OS-level "reduce motion" accessibility setting so animated
// components can skip their transition and jump straight to the end state.
function useReducedMotionPref() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => mounted && setReduced(value));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

function useFocusRing() {
  const [focused, setFocused] = useState(false);
  return { focused, onFocus: () => setFocused(true), onBlur: () => setFocused(false) };
}

export function FieldLabel({ label }: { label: string }) {
  return <Text style={styles.label}>{label}</Text>;
}

export function Input(props: TextInputProps) {
  const { focused, onFocus, onBlur } = useFocusRing();
  return (
    <View style={[styles.input, focused && styles.focusRing]}>
      <TextInput
        placeholderTextColor={MUTED}
        {...props}
        onFocus={e => {
          onFocus();
          props.onFocus?.(e);
        }}
        onBlur={e => {
          onBlur();
          props.onBlur?.(e);
        }}
        style={[styles.inputField, props.style]}
      />
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const isDisabled = disabled || loading;
  const { focused, onFocus, onBlur } = useFocusRing();
  const reducedMotion = useReducedMotionPref();
  const pressedAmount = useRef(new Animated.Value(0)).current;

  function setPressed(isPressed: boolean) {
    if (reducedMotion) {
      pressedAmount.setValue(isPressed ? 1 : 0);
      return;
    }
    Animated.timing(pressedAmount, {
      toValue: isPressed ? 1 : 0,
      duration: TRANSITION_MS,
      useNativeDriver: false,
    }).start();
  }

  const backgroundColor = pressedAmount.interpolate({
    inputRange: [0, 1],
    outputRange: [ACCENT_DARK.primary, ACCENT_DARK.primaryActive],
  });

  return (
    <Animated.View style={[styles.button, { backgroundColor }, isDisabled && styles.buttonDisabled]}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled }}
        style={[styles.buttonTouchable, focused && styles.focusRing]}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onFocus={onFocus}
        onBlur={onBlur}
        onPress={onPress}
        disabled={isDisabled}
        activeOpacity={1}
      >
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{label}</Text>}
      </TouchableOpacity>
    </Animated.View>
  );
}

export interface SelectOption<T> {
  value: T;
  label: string;
}

export function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
  placeholder = 'All',
}: {
  label: string;
  value: T | null;
  options: SelectOption<T>[];
  onChange: (value: T | null) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const { focused, onFocus, onBlur } = useFocusRing();
  const selected = options.find(option => option.value === value);

  return (
    <>
      <View style={[styles.select, focused && styles.focusRing]}>
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.selectTouchable}
          onPress={() => setOpen(true)}
          onFocus={onFocus}
          onBlur={onBlur}
          activeOpacity={0.7}
        >
          <Text style={[styles.selectText, !selected && styles.selectPlaceholder]} numberOfLines={1}>
            {selected ? selected.label : placeholder}
          </Text>
          <Text accessibilityLabel="Open" style={styles.selectChevron}>⌄</Text>
        </TouchableOpacity>
      </View>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity
          accessibilityLabel="Close"
          style={styles.selectOverlay}
          activeOpacity={1}
          onPress={() => setOpen(false)}
        >
          <View style={styles.selectSheet}>
            <Text style={styles.selectSheetTitle}>{label}</Text>
            <FlatList
              data={options}
              keyExtractor={option => String(option.value)}
              ListHeaderComponent={
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.selectOption}
                  onPress={() => {
                    onChange(null);
                    setOpen(false);
                  }}
                >
                  <Text style={[styles.selectOptionText, !value && styles.selectOptionTextActive]}>{placeholder}</Text>
                </TouchableOpacity>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.selectOption}
                  onPress={() => {
                    onChange(item.value);
                    setOpen(false);
                  }}
                >
                  <Text style={[styles.selectOptionText, value === item.value && styles.selectOptionTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

export function MultiSelect<T extends string | number>({
  label,
  values,
  options,
  onChange,
  placeholder = 'None selected',
}: {
  label: string;
  values: T[];
  options: SelectOption<T>[];
  onChange: (values: T[]) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const { focused, onFocus, onBlur } = useFocusRing();
  const selectedLabels = options.filter(option => values.includes(option.value)).map(option => option.label);

  function toggle(value: T) {
    onChange(values.includes(value) ? values.filter(existing => existing !== value) : [...values, value]);
  }

  return (
    <>
      <View style={[styles.select, focused && styles.focusRing]}>
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.selectTouchable}
          onPress={() => setOpen(true)}
          onFocus={onFocus}
          onBlur={onBlur}
          activeOpacity={0.7}
        >
          <Text style={[styles.selectText, selectedLabels.length === 0 && styles.selectPlaceholder]} numberOfLines={1}>
            {selectedLabels.length > 0 ? selectedLabels.join(', ') : placeholder}
          </Text>
          <Text accessibilityLabel="Open" style={styles.selectChevron}>⌄</Text>
        </TouchableOpacity>
      </View>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity
          accessibilityLabel="Close"
          style={styles.selectOverlay}
          activeOpacity={1}
          onPress={() => setOpen(false)}
        >
          <View style={styles.selectSheet}>
            <Text style={styles.selectSheetTitle}>{label}</Text>
            <FlatList
              data={options}
              keyExtractor={option => String(option.value)}
              renderItem={({ item }) => {
                const checked = values.includes(item.value);
                return (
                  <TouchableOpacity
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    style={styles.selectOption}
                    onPress={() => toggle(item.value)}
                  >
                    <View style={styles.multiSelectRow}>
                      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                        {checked ? <Text style={styles.checkboxMark}>✓</Text> : null}
                      </View>
                      <Text style={[styles.selectOptionText, checked && styles.selectOptionTextActive]}>{item.label}</Text>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
            <TouchableOpacity accessibilityRole="button" style={styles.multiSelectDone} onPress={() => setOpen(false)}>
              <Text style={styles.multiSelectDoneText}>Done</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

export function Card({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardInner}>{children}</View>
    </View>
  );
}

export function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return <Text style={styles.error}>{message}</Text>;
}

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'warn' | 'good' | 'crit' }) {
  return (
    <View style={[styles.badge, styles[`badge_${tone}`]]}>
      <Text style={[styles.badgeText, styles[`badgeText_${tone}`]]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  focusRing: { borderWidth: 3, borderColor: TEXT },

  label: { color: MUTED, fontSize: 12.5, fontWeight: '700', letterSpacing: 0.2, marginBottom: 6, marginTop: 14 },

  input: { backgroundColor: SURFACE, borderRadius: RADIUS, borderWidth: BORDER_WIDTH, borderColor: BORDER },
  inputField: { paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: TEXT, fontWeight: '500' },

  button: { marginTop: 18, borderRadius: BUTTON_RADIUS },
  buttonDisabled: { opacity: 0.45 },
  buttonTouchable: { height: 48, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '600' },

  card: { marginBottom: 14, backgroundColor: SURFACE, borderRadius: RADIUS, borderWidth: BORDER_WIDTH, borderColor: BORDER },
  cardInner: { padding: 16 },

  error: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
    backgroundColor: ACCENT_DARK.orange,
    padding: 10,
    borderRadius: RADIUS - 2,
  },

  select: { backgroundColor: SURFACE, borderRadius: RADIUS, borderWidth: BORDER_WIDTH, borderColor: BORDER },
  selectTouchable: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  selectText: { fontSize: 14, color: TEXT, fontWeight: '500', flex: 1 },
  selectPlaceholder: { color: MUTED },
  selectChevron: { color: ACCENT_DARK.primary, fontSize: 16, marginLeft: 8, fontWeight: '700' },
  selectOverlay: { flex: 1, backgroundColor: 'rgba(31,41,55,0.5)', justifyContent: 'flex-end' },
  selectSheet: {
    backgroundColor: SURFACE,
    borderTopLeftRadius: RADIUS,
    borderTopRightRadius: RADIUS,
    borderTopWidth: BORDER_WIDTH,
    borderTopColor: BORDER,
    maxHeight: '60%',
    paddingBottom: 12,
  },
  selectSheetTitle: { fontSize: 13, fontWeight: '700', color: MUTED, letterSpacing: 0.2, padding: 16, paddingBottom: 8 },
  selectOption: { paddingHorizontal: 16, paddingVertical: 13, borderTopWidth: BORDER_WIDTH, borderTopColor: BORDER },
  selectOptionText: { fontSize: 14, color: TEXT, fontWeight: '500' },
  selectOptionTextActive: { color: ACCENT_DARK.primary, fontWeight: '700' },

  multiSelectRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: BORDER_WIDTH * 1.5,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: ACCENT_DARK.primary, borderColor: ACCENT_DARK.primary },
  checkboxMark: { color: '#fff', fontSize: 13, fontWeight: '700' },
  multiSelectDone: {
    margin: 12,
    height: 44,
    borderRadius: BUTTON_RADIUS,
    backgroundColor: ACCENT_DARK.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  multiSelectDoneText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  badge: { borderRadius: RADIUS - 2, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  badge_neutral: { backgroundColor: BORDER },
  badge_warn: { backgroundColor: ACCENT.amber },
  badge_good: { backgroundColor: ACCENT_DARK.green },
  badge_crit: { backgroundColor: ACCENT_DARK.orange },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.2 },
  badgeText_neutral: { color: TEXT },
  badgeText_warn: { color: TEXT },
  badgeText_good: { color: '#fff' },
  badgeText_crit: { color: '#fff' },
});
