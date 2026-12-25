import React from 'react';
// @ts-ignore React Native declarations require a compatible moduleResolution setting.
import { Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { EntriesStackNavigator } from './EntriesStackNavigator';
import { MovementsScreen } from '../screens/MovementsScreen';
import { RegistersScreen } from '../screens/RegistersScreen';
import { WeighbridgeScreen } from '../screens/WeighbridgeScreen';
import { GrnScreen } from '../screens/GrnScreen';
import { AdminScreen } from '../screens/AdminScreen';
import { AccountScreen } from '../screens/AccountScreen';
import { useAuth } from '../auth/AuthContext';

const Tab = createBottomTabNavigator();

// Plain Unicode glyphs instead of a vector-icon font, so the tab bar needs no native linking.
const TAB_GLYPHS: Record<string, string> = {
  Entries: '\u2302', // house
  Movements: '\u21c4', // left-right arrows
  Registers: '\u25a4', // filled register/list square
  Weighbridge: '\u2696', // scale
  Store: '\u25a4', // filled register/list square (GRN / store work queue)
  Admin: '\u2699', // gear
  Account: '\u25c9', // fisheye (person placeholder)
};

function TabIcon({ routeName, color, size }: { routeName: string; color: string; size: number }) {
  return <Text style={{ color, fontSize: size }}>{TAB_GLYPHS[routeName] ?? '\u2022'}</Text>;
}

export function TabNavigator() {
  const { user } = useAuth();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: '#1d3a6e',
        tabBarInactiveTintColor: '#8a97a6',
        tabBarIcon: ({ color, size }) => <TabIcon routeName={route.name} color={color} size={size} />,
      })}
    >
      <Tab.Screen name="Entries" component={EntriesStackNavigator} />
      <Tab.Screen name="Movements" component={MovementsScreen} />
      <Tab.Screen name="Registers" component={RegistersScreen} />
      {user?.role === 'weighbridge_operator' || user?.role === 'admin' ? (
        <Tab.Screen name="Weighbridge" component={WeighbridgeScreen} />
      ) : null}
      {/* Matches the backend's GRN_LIST_ROLES (app/auth.py) for GET /api/grn. */}
      {user?.role === 'admin' || user?.role === 'store_incharge' || user?.role === 'site_supervisor' ? (
        <Tab.Screen name="Store" component={GrnScreen} />
      ) : null}
      {user?.role === 'admin' ? <Tab.Screen name="Admin" component={AdminScreen} /> : null}
      <Tab.Screen name="Account" component={AccountScreen} />
    </Tab.Navigator>
  );
}
