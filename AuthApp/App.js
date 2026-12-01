import React, { useState } from 'react';
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AuthProvider, useAuth } from './src/AuthContext';
import AuthScreens from './src/screens/AuthScreens';
import { Account, Home, Security, Sessions } from './src/screens/AppScreens';
import Exercises from './src/screens/Exercises';
import { colors } from './src/ui';

const TABS = { Home, Security, Sessions, Account, Exercises };

function Root() {
  const { user, loading } = useAuth();
  const [tab, setTab] = useState('Home');

  if (loading) return <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>;

  if (!user) {
    if (tab !== 'Home') setTab('Home');
    return <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><AuthScreens /></ScrollView>;
  }

  const Screen = TABS[tab];
  return (
    <View style={styles.fill}>
      {tab === 'Exercises' ? <Exercises /> : (
        <ScrollView key={tab} style={styles.fill} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Screen />
        </ScrollView>
      )}
      <View style={styles.tabs}>
        {Object.keys(TABS).map((name) => (
          <Pressable key={name} accessibilityRole="button" style={styles.tab} onPress={() => setTab(name)}>
            <Text style={[styles.tabText, tab === name && styles.tabActive]}>{name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaView style={styles.safe}>
      <AuthProvider>
        <Root />
      </AuthProvider>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 18, paddingTop: 36 },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  tabText: { color: colors.muted, fontWeight: '600', fontSize: 13 },
  tabActive: { color: colors.primary, fontWeight: '800' },
});
