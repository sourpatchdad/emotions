import './src/i18n';
import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme, DefaultTheme, type Theme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { AlbertSans_300Light } from '@expo-google-fonts/albert-sans/300Light';
import { AlbertSans_400Regular } from '@expo-google-fonts/albert-sans/400Regular';
import { AlbertSans_600SemiBold } from '@expo-google-fonts/albert-sans/600SemiBold';
import { SourceSans3_400Regular } from '@expo-google-fonts/source-sans-3/400Regular';
import { SourceSans3_500Medium } from '@expo-google-fonts/source-sans-3/500Medium';
import { SourceSans3_600SemiBold } from '@expo-google-fonts/source-sans-3/600SemiBold';
import { useTranslation } from 'react-i18next';
import { CheckInsProvider } from './src/db';
import { SafeEdges } from './src/components/ui/SafeEdges';
import { dayKey } from './src/components/history/dates';
// Sets how a daily reminder behaves when it arrives while the app is open.
import './src/settings/reminders';
import CheckInScreen from './src/screens/CheckInScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import MomentsScreen from './src/screens/MomentsScreen';
import { BookIcon, CalendarIcon, WheelIcon } from './src/components/ui/Icons';
import { space, type, usePalette, type Palette } from './src/theme';

const Tab = createBottomTabNavigator();

function navTheme(p: Palette): Theme {
  const base = p.scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: p.ink,
      background: p.bg,
      card: p.bg,
      text: p.ink,
      border: p.hair,
      notification: p.danger,
    },
  };
}

function Tabs() {
  const p = usePalette();
  const { t } = useTranslation();
  // History hands a day to the wheel, and the wheel hands the saved day back. Today is null,
  // so the check-in is logged for now, and fromHistory remembers where it started.
  const [logDay, setLogDay] = useState<string | null>(null);
  const [fromHistory, setFromHistory] = useState(false);
  /** Counts visits from History, so the same day can be asked for twice. */
  const [visit, setVisit] = useState(0);
  const [showDay, setShowDay] = useState<{ day: string } | null>(null);
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.ink,
        tabBarInactiveTintColor: p.inkSoft,
        tabBarStyle: { backgroundColor: p.bg, borderTopColor: p.hair },
        tabBarIconSize: space.xl,
        tabBarLabelStyle: type.tabLabel,
      }}
    >
      <Tab.Screen
        name="CheckIn"
        // Coming here by the tab is a fresh start, unless a past day is still named on screen.
        listeners={{ tabPress: () => setFromHistory(logDay !== null) }}
        options={{
          title: t('tabs.checkIn'),
          tabBarIcon: ({ color, size }) => <WheelIcon color={color} size={size} />,
        }}
      >
        {({ navigation }) => (
          <CheckInScreen
            day={logDay}
            visit={visit}
            onClearDay={() => {
              setLogDay(null);
              setFromHistory(false);
            }}
            onLogged={
              fromHistory
                ? (day) => {
                    setLogDay(null);
                    setFromHistory(false);
                    setShowDay({ day });
                    navigation.navigate('History');
                  }
                : undefined
            }
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="History"
        options={{
          title: t('tabs.history'),
          tabBarIcon: ({ color, size }) => <CalendarIcon color={color} size={size} />,
        }}
      >
        {({ navigation }) => (
          <HistoryScreen
            show={showDay}
            onAdd={(day) => {
              setLogDay(day === dayKey(new Date()) ? null : day);
              setFromHistory(true);
              setVisit((n) => n + 1);
              navigation.navigate('CheckIn');
            }}
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Moments"
        component={MomentsScreen}
        options={{
          title: t('tabs.moments'),
          tabBarIcon: ({ color, size }) => <BookIcon color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  const p = usePalette();
  const [fontsLoaded, fontError] = useFonts({
    AlbertSans_300Light,
    AlbertSans_400Regular,
    AlbertSans_600SemiBold,
    SourceSans3_400Regular,
    SourceSans3_500Medium,
    SourceSans3_600SemiBold,
  });
  // Let the platform fall back to its system face if a bundled font fails.
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <SafeEdges>
        <CheckInsProvider>
          <NavigationContainer theme={navTheme(p)}>
            <StatusBar style={p.scheme === 'dark' ? 'light' : 'dark'} />
            <Tabs />
          </NavigationContainer>
        </CheckInsProvider>
      </SafeEdges>
    </SafeAreaProvider>
  );
}
