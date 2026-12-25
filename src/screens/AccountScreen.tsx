import React from 'react';
// @ts-ignore React Native's generated declarations require a newer moduleResolution setting.
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { Card, PrimaryButton } from '../components/ui';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  security_guard: 'Security guard',
  weighbridge_operator: 'Weighbridge operator',
  store_incharge: 'Store in-charge',
  quality_inspector: 'Quality inspector',
  site_supervisor: 'Site supervisor',
};

export function AccountScreen() {
  const { user, logout } = useAuth();

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.title}>Account</Text>
        </View>
        <View style={styles.content}>
          <Card>
            <Text style={styles.name}>{user?.full_name}</Text>
            <Text style={styles.meta}>@{user?.username}</Text>
            <Text style={styles.meta}>{user ? ROLE_LABELS[user.role] ?? user.role : ''}</Text>
          </Card>
          <PrimaryButton label="Log out" onPress={logout} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1, backgroundColor: '#f6f8fa' },
  header: { paddingHorizontal: 16, paddingTop: 12 },
  title: { fontSize: 22, fontWeight: '800', color: '#15263a' },
  content: { padding: 16 },
  name: { fontSize: 16, fontWeight: '700', color: '#15263a' },
  meta: { fontSize: 13, color: '#526171', marginTop: 4 },
});
