import React, { useState } from 'react';
// @ts-ignore React Native's package types require bundler-compatible module resolution.
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { ErrorText, PrimaryButton } from '../components/ui';
import { ACCENT, ACCENT_DARK, BG, BORDER, BORDER_WIDTH, MUTED, RADIUS, SURFACE, TEXT } from '../components/flat';
import { extractErrorMessage } from '../api/client';

// Thin callback to the app's full accent palette — the same tiles used for badges and buttons
// everywhere else, laid out as a little brand mark rather than used as a gradient.
const STRIPE_COLORS = [ACCENT.orange, ACCENT.green, ACCENT.amber, ACCENT.purple, ACCENT.cyan];

function IconField({
  icon,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  rightAction,
  autoCapitalize,
}: {
  icon: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  rightAction?: { label: string; onPress: () => void };
  autoCapitalize?: 'none' | 'sentences';
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.fieldRow, focused && styles.fieldRowFocused]}>
      <View style={styles.fieldIconWrap}>
        <Text style={styles.fieldIcon}>{icon}</Text>
      </View>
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
      {rightAction ? (
        <TouchableOpacity accessibilityRole="button" onPress={rightAction.onPress} style={styles.fieldAction} hitSlop={8}>
          <Text style={styles.fieldActionText}>{rightAction.label}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function LoginScreen() {
  const { login } = useAuth();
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
      setError(extractErrorMessage(err, 'Could not log in. Check your credentials and try again.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SafeAreaView>
      <KeyboardAvoidingView style={[styles.flex, styles.screen]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brandBand}>
            {/* Oversized, low-opacity flat shapes bleeding off the band's edges — decoration only. */}
            <View pointerEvents="none" style={[styles.decoCircle, styles.decoCircleTopLeft, { backgroundColor: ACCENT.cyan }]} />
            <View pointerEvents="none" style={[styles.decoCircle, styles.decoCircleBottomRight, { backgroundColor: ACCENT.purple }]} />
            <View pointerEvents="none" style={[styles.decoSquare, styles.decoSquareTopRight, { backgroundColor: ACCENT.amber }]} />

            <View style={styles.logoRing}>
              <View style={styles.logoBadge}>
                <Text style={styles.logoGlyph}>🚧</Text>
              </View>
            </View>
            <Text style={styles.title}>GatePass</Text>
            <Text style={styles.subtitle}>Plant gate-entry & materials control</Text>

            <View style={styles.stripe}>
              {STRIPE_COLORS.map(color => (
                <View key={color} style={[styles.stripeTile, { backgroundColor: color }]} />
              ))}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardHeading}>Welcome back</Text>
            <Text style={styles.cardSubheading}>Sign in with the account your site admin set up for you.</Text>

            <Text style={styles.fieldLabel}>Username, email or phone</Text>
            <IconField icon="👤" value={username} onChangeText={setUsername} placeholder="e.g. guard01" />

            <Text style={styles.fieldLabel}>Password</Text>
            <IconField
              icon="🔒"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry={!showPassword}
              rightAction={{ label: showPassword ? 'Hide' : 'Show', onPress: () => setShowPassword(v => !v) }}
            />

            <ErrorText message={error} />
            <PrimaryButton label="Log in" onPress={handleSubmit} loading={isSubmitting} />

            <Text style={styles.footnote}>Don't have an account? Contact your site admin.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const DECO_CIRCLE_SIZE = 180;
const DECO_SQUARE_SIZE = 70;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center' },

  brandBand: {
    backgroundColor: ACCENT_DARK.blue,
    alignItems: 'center',
    paddingTop: 56,
    paddingBottom: 36,
    paddingHorizontal: 24,
    overflow: 'hidden',
  },
  decoCircle: { position: 'absolute', width: DECO_CIRCLE_SIZE, height: DECO_CIRCLE_SIZE, borderRadius: DECO_CIRCLE_SIZE / 2, opacity: 0.16 },
  decoCircleTopLeft: { top: -DECO_CIRCLE_SIZE * 0.55, left: -DECO_CIRCLE_SIZE * 0.45 },
  decoCircleBottomRight: { bottom: -DECO_CIRCLE_SIZE * 0.6, right: -DECO_CIRCLE_SIZE * 0.4 },
  decoSquare: { position: 'absolute', width: DECO_SQUARE_SIZE, height: DECO_SQUARE_SIZE, borderRadius: 16, opacity: 0.18, transform: [{ rotate: '24deg' }] },
  decoSquareTopRight: { top: 18, right: 28 },

  logoRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: ACCENT.amber,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    // Soft drop shadow — lifts the badge off the brand band instead of sitting flush on it.
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 5,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoGlyph: { fontSize: 30 },
  title: { fontSize: 28, fontWeight: '800', color: '#fff', textAlign: 'center', letterSpacing: 0.3 },
  subtitle: { fontSize: 13.5, color: 'rgba(255,255,255,0.85)', textAlign: 'center', marginTop: 4, fontWeight: '600' },

  stripe: { flexDirection: 'row', gap: 6, marginTop: 20 },
  stripeTile: { width: 22, height: 6, borderRadius: 3 },

  card: {
    margin: 24,
    marginTop: -24,
    backgroundColor: SURFACE,
    borderRadius: RADIUS,
    borderWidth: BORDER_WIDTH,
    borderColor: BORDER,
    padding: 20,
    // Light elevation so the card reads as floating above the band and the page background.
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  cardHeading: { fontSize: 19, fontWeight: '800', color: TEXT },
  cardSubheading: { fontSize: 13, color: MUTED, fontWeight: '500', marginTop: 4, marginBottom: 16, lineHeight: 18 },

  fieldLabel: { color: MUTED, fontSize: 12.5, fontWeight: '700', letterSpacing: 0.2, marginBottom: 6, marginTop: 14 },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BG,
    borderRadius: RADIUS,
    borderWidth: BORDER_WIDTH,
    borderColor: BORDER,
  },
  fieldRowFocused: {
    borderColor: ACCENT_DARK.blue,
    borderWidth: 2,
    // Faint blue glow on focus — echoes the border color instead of a generic black shadow.
    shadowColor: ACCENT_DARK.blue,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
  },
  fieldIconWrap: { width: 42, alignItems: 'center', justifyContent: 'center' },
  fieldIcon: { fontSize: 16 },
  fieldInput: { flex: 1, paddingVertical: 11, paddingRight: 10, fontSize: 14, color: TEXT, fontWeight: '500' },
  fieldAction: { paddingHorizontal: 14, paddingVertical: 11 },
  fieldActionText: { color: ACCENT_DARK.blue, fontSize: 12.5, fontWeight: '700' },

  footnote: { textAlign: 'center', color: MUTED, fontSize: 12.5, fontWeight: '500', marginTop: 16 },
});
