import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '@/context/AppContext';
import { useTheme } from '@/context/ThemeContext';
import { getSupportItemStatus } from '@/utils/calculations';

interface TabIconProps {
  name: keyof typeof Ionicons.glyphMap;
  focused: boolean;
  color: string;
  activeBg: string;
  badgeCount?: number;
  badgeColor?: string;
  badgeTextColor?: string;
}

function TabIcon({
  name,
  focused,
  color,
  activeBg,
  badgeCount = 0,
  badgeColor = '#F59E0B',
  badgeTextColor = '#090D16',
}: TabIconProps) {
  return (
    <View style={[styles.iconPill, focused && { backgroundColor: activeBg }]}>
      <Ionicons name={name} size={20} color={color} />
      {badgeCount > 0 ? (
        <View style={[styles.badge, { backgroundColor: badgeColor }]}>
          <Text style={[styles.badgeText, { color: badgeTextColor }]}>
            {badgeCount > 9 ? '9+' : badgeCount}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { data, now } = useApp();
  const bottomPad = Math.max(insets.bottom, 8);

  const dueSupportCount = useMemo(
    () =>
      data.supportItems.filter(
        (item) => getSupportItemStatus(item, data.supportDoseLogs, now).isDueNow
      ).length,
    [data.supportItems, data.supportDoseLogs, now]
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 62 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
        },
        tabBarActiveTintColor: colors.greenLight,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Início',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              name={focused ? 'shield-checkmark' : 'shield-checkmark-outline'}
              focused={focused}
              color={focused ? colors.greenLight : colors.textMuted}
              activeBg={colors.greenSoft}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Evolução',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              name={focused ? 'stats-chart' : 'stats-chart-outline'}
              focused={focused}
              color={focused ? colors.greenLight : colors.textMuted}
              activeBg={colors.greenSoft}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="support"
        options={{
          title: 'Apoio',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              name={focused ? 'medkit' : 'medkit-outline'}
              focused={focused}
              color={focused ? colors.greenLight : colors.textMuted}
              activeBg={colors.greenSoft}
              badgeCount={dueSupportCount}
              badgeColor={colors.gold}
              badgeTextColor={isDark ? '#090D16' : '#FFFFFF'}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Ajustes',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              name={focused ? 'settings' : 'settings-outline'}
              focused={focused}
              color={focused ? colors.greenLight : colors.textMuted}
              activeBg={colors.greenSoft}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    width: 44,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 1,
    right: 4,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#090D16',
    fontSize: 9,
    fontWeight: '900',
  },
});
