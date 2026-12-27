import React, { useState } from 'react';
// @ts-ignore React Native's package types require bundler-compatible module resolution.
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { BORDER, MUTED, RADIUS, SURFACE, TEXT } from '../components/flat';
import { extractErrorMessage } from '../api/client';
import { useToast } from '../components/Toast';

// Theme for this screen only — a dark "ops portal" hero over a floating white
// sign-in card, distinct from the flat light palette used elsewhere in the app.
const HERO_BG = '#0F171E';
const ORANGE = '#D86533';
const ORANGE_DEEP = '#AB4A22';
const PEACH = '#FAEEE8';
const HERO_TEXT_MUTED = '#9AA5B1';
const HERO_TEXT_FAINT = '#6B7682';
const CHECK_BG = 'rgba(216,102,51,0.18)';

function CheckRow({ label }: { label: string }) {
  return (
    <View style={styles.checkRow}>
      <View style={styles.checkBadge}>
        <Text style={styles.checkMark}>✓</Text>
      </View>
      <Text style={styles.checkText}>{label}</Text>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  rightAction,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  rightAction?: { label: string; onPress: () => void };
  autoCapitalize?: 'none' | 'sentences';
}) {
  const [focused, setFocused] = useState(false);
  return (
    <>
      <View style={styles.fieldLabelRow}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {rightAction ? (
          <TouchableOpacity accessibilityRole="button" onPress={rightAction.onPress} hitSlop={8}>
            <Text style={styles.fieldActionText}>{rightAction.label}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={[styles.fieldRow, focused && styles.fieldRowFocused]}>
        <TextInput
          // Android doesn't redraw an already-mounted input when secureTextEntry changes
          // mid-session, so force a remount by keying on it whenever this field can toggle.
          key={String(secureTextEntry)}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={MUTED}
          secureTextEntry={secureTextEntry}
          autoCapitalize={autoCapitalize ?? 'none'}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.fieldInput}
        />
      </View>
    </>
  );
}

export function LoginScreen() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    if (!username.trim() || !password || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await login(username.trim(), password);
    } catch (err) {
      const message = extractErrorMessage(err, 'Could not log in. Check your credentials and try again.');
      setError(message);
      showToast(message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SafeAreaView {...({ style: styles.screen } as any)}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.hero}>
            <View style={styles.topBar}>
              <View style={styles.brandRow}>
                <View style={styles.brandMark}>
                  <Text style={styles.brandMarkText}>G</Text>
                </View>
                <Text style={styles.brandWordmark}>GatePass</Text>
              </View>
              <Text style={styles.portalLabel}>SECURE ACCESS PORTAL</Text>
            </View>

            <Text style={styles.eyebrow}>GATE OPERATIONS, SIMPLIFIED</Text>
            <Text style={styles.headline}>
              Every arrival.{'\n'}
              <Text style={styles.headlineAccent}>Accounted for.</Text>
            </Text>
            <Text style={styles.heroSubtext}>
              One secure workspace for vehicle entry, site operations, and weighbridge teams.
            </Text>

            <View style={styles.checklist}>
              <CheckRow label="Clear vehicle entry records" />
              <CheckRow label="Connected weighbridge workflow" />
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.shieldBadge}>
              <Text style={styles.shieldGlyph}>🛡️</Text>
            </View>
            <Text style={styles.cardEyebrow}>WELCOME BACK</Text>
            <Text style={styles.cardHeading}>Sign in to GatePass</Text>
            <Text style={styles.cardSubheading}>Enter your work credentials to continue.</Text>

            <Field label="Username" value={username} onChangeText={setUsername} placeholder="e.g. admin@yourcompany.com" />
            <Field
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry={!showPassword}
              rightAction={{ label: showPassword ? 'Hide' : 'Show', onPress: () => setShowPassword(v => !v) }}
            />

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ disabled: isSubmitting }}
              style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={isSubmitting}
              activeOpacity={0.85}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={styles.submitButtonText}>Sign in securely</Text>
                  <Text style={styles.submitButtonArrow}>→</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.divider} />
            <Text style={styles.secureFootnote}>🔒 Secure access for authorized team members</Text>
          </View>

          <Text style={styles.pageFootnote}>GatePass • SITE OPERATIONS PLATFORM</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: HERO_BG },
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },

  hero: { backgroundColor: HERO_BG, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 28 },

  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandMark: { width: 32, height: 32, borderRadius: 9, backgroundColor: ORANGE, alignItems: 'center', justifyContent: 'center' },
  brandMarkText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  brandWordmark: { color: '#fff', fontWeight: '800', fontSize: 17 },
  portalLabel: { color: HERO_TEXT_FAINT, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.8 },

  eyebrow: { color: HERO_TEXT_FAINT, fontSize: 11.5, fontWeight: '700', letterSpacing: 1.2, marginBottom: 10 },
  headline: { fontSize: 30, fontWeight: '800', color: '#fff', lineHeight: 36 },
  headlineAccent: { color: ORANGE },
  heroSubtext: { color: HERO_TEXT_MUTED, fontSize: 14.5, fontWeight: '500', lineHeight: 21, marginTop: 14, maxWidth: 340 },

  checklist: { marginTop: 20, gap: 12 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkBadge: { width: 22, height: 22, borderRadius: 11, backgroundColor: CHECK_BG, alignItems: 'center', justifyContent: 'center' },
  checkMark: { color: ORANGE, fontSize: 12, fontWeight: '800' },
  checkText: { color: HERO_TEXT_MUTED, fontSize: 13.5, fontWeight: '600' },

  card: {
    marginHorizontal: 20,
    marginTop: -8,
    backgroundColor: SURFACE,
    borderRadius: 24,
    padding: 24,
    // Lifts the card off the dark hero behind it.
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 8,
  },
  shieldBadge: { width: 48, height: 48, borderRadius: 14, backgroundColor: PEACH, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  shieldGlyph: { fontSize: 20 },
  cardEyebrow: { color: ORANGE_DEEP, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.8, marginBottom: 6 },
  cardHeading: { fontSize: 21, fontWeight: '800', color: TEXT },
  cardSubheading: { fontSize: 13.5, color: MUTED, fontWeight: '500', marginTop: 4, marginBottom: 18, lineHeight: 18 },

  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 6 },
  fieldLabel: { color: TEXT, fontSize: 13, fontWeight: '600' },
  fieldActionText: { color: ORANGE_DEEP, fontSize: 12.5, fontWeight: '700' },
  fieldRow: {
    borderRadius: RADIUS,
    borderWidth: 1.5,
    borderColor: BORDER,
    backgroundColor: SURFACE,
  },
  fieldRowFocused: { borderColor: ORANGE_DEEP },
  fieldInput: { paddingHorizontal: 14, paddingVertical: 12, fontSize: 14.5, color: TEXT, fontWeight: '500' },

  errorText: {
    color: ORANGE_DEEP,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 14,
  },

  submitButton: {
    marginTop: 20,
    height: 52,
    borderRadius: 14,
    backgroundColor: ORANGE_DEEP,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: { color: '#fff', fontSize: 15.5, fontWeight: '700' },
  submitButtonArrow: { color: '#fff', fontSize: 16, fontWeight: '700' },

  divider: { height: 1, backgroundColor: BORDER, marginTop: 20, marginBottom: 14 },
  secureFootnote: { textAlign: 'center', color: MUTED, fontSize: 12, fontWeight: '500' },

  pageFootnote: {
    textAlign: 'center',
    color: HERO_TEXT_FAINT,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginTop: 22,
    marginBottom: 28,
  },
});
