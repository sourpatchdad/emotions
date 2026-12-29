import './src/i18n';
import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme, DefaultTheme, type Theme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Jost_300Light } from '@expo-google-fonts/jost/300Light';
import { Jost_400Regular } from '@expo-google-fonts/jost/400Regular';
import { Jost_600SemiBold } from '@expo-google-fonts/jost/600SemiBold';
import { Karla_400Regular } from '@expo-google-fonts/karla/400Regular';
import { Karla_500Medium } from '@expo-google-fonts/karla/500Medium';
import { Karla_600SemiBold } from '@expo-google-fonts/karla/600SemiBold';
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
  /** Counts taps on the Check in tab while it is already open. */
  const [reset, setReset] = useState(0);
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
        listeners={({ navigation }) => ({
          tabPress: () => {
            if (navigation.isFocused()) {
              // Already here: clear the wheel and go back to now.
              setLogDay(null);
              setFromHistory(false);
              setReset((n) => n + 1);
            } else {
              // From another tab, feelings already picked are kept. The check-in no longer goes back
              // to History, unless a past day is still named on screen.
              setFromHistory(logDay !== null);
            }
          },
        })}
        options={{
          title: t('tabs.checkIn'),
          tabBarIcon: ({ color, size }) => <WheelIcon color={color} size={size} />,
        }}
      >
        {({ navigation }) => (
          <CheckInScreen
            day={logDay}
            visit={visit}
            reset={reset}
            onScreen={() => navigation.isFocused()}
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
    Jost_300Light,
    Jost_400Regular,
    Jost_600SemiBold,
    Karla_400Regular,
    Karla_500Medium,
    Karla_600SemiBold,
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
