import React from 'react';
// @ts-ignore React Native's generated declarations require newer module resolution.
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { EntryListScreen } from '../screens/EntryListScreen';
import { NewEntryScreen } from '../screens/NewEntryScreen';
import { EntryDetailScreen } from '../screens/EntryDetailScreen';

export type EntriesStackParamList = {
  EntryList: undefined;
  NewEntry: undefined;
  EntryDetail: { entryId: number };
};

const Stack = createNativeStackNavigator<EntriesStackParamList>();

export function EntriesStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerTintColor: '#1d3a6e' }}>
      <Stack.Screen
        name="EntryList"
        component={EntryListScreen}
        options={({ navigation }) => ({
          title: 'Passes',
          headerRight: () => (
            <TouchableOpacity accessibilityRole="button" onPress={() => navigation.navigate('NewEntry')}>
              <Text style={styles.headerAction}>New gate-in</Text>
            </TouchableOpacity>
          ),
        })}
      />
      <Stack.Screen name="NewEntry" component={NewEntryScreen} options={{ title: 'New gate-in' }} />
      <Stack.Screen name="EntryDetail" component={EntryDetailScreen} options={{ title: 'Pass detail' }} />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  headerAction: { color: '#1d3a6e', fontSize: 14, fontWeight: '700' },
});
