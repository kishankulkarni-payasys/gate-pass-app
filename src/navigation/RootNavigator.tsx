import React from 'react';
// @ts-ignore React Native's generated declarations aren't resolved by the current moduleResolution setting.
import { ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { LoginScreen } from '../screens/LoginScreen';
import { TabNavigator } from './TabNavigator';

export function RootNavigator() {
  const { user, isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return (
      <SafeAreaView {...({ style: styles.loading } as any)}>
        <ActivityIndicator color="#1d3a6e" size="large" />
      </SafeAreaView>
    );
  }

  return user ? <TabNavigator /> : <LoginScreen />;
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
});
