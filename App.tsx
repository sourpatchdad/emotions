import './src/i18n';
import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme, DefaultTheme, type Theme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Fraunces_400Regular } from '@expo-google-fonts/fraunces';
import { AlegreyaSans_400Regular, AlegreyaSans_500Medium, AlegreyaSans_700Bold } from '@expo-google-fonts/alegreya-sans';
import { useTranslation } from 'react-i18next';
import { CheckInsProvider } from './src/db';
import CheckInScreen from './src/screens/CheckInScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import { CalendarIcon, WheelIcon } from './src/components/ui/Icons';
import { ui, usePalette, type Palette } from './src/theme';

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
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.ink,
        tabBarInactiveTintColor: p.inkSoft,
        tabBarStyle: { backgroundColor: p.bg, borderTopColor: p.hair },
        tabBarLabelStyle: { ...ui.medium, fontSize: 12 },
      }}
    >
      <Tab.Screen
        name="CheckIn"
        component={CheckInScreen}
        options={{
          title: t('tabs.checkIn'),
          tabBarIcon: ({ color, size }) => <WheelIcon color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{
          title: t('tabs.history'),
          tabBarIcon: ({ color, size }) => <CalendarIcon color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  const p = usePalette();
  const [fontsLoaded] = useFonts({ Fraunces_400Regular, AlegreyaSans_400Regular, AlegreyaSans_500Medium, AlegreyaSans_700Bold });
  if (!fontsLoaded) return null;
  return (
    <SafeAreaProvider>
      <CheckInsProvider>
        <NavigationContainer theme={navTheme(p)}>
          <StatusBar style={p.scheme === 'dark' ? 'light' : 'dark'} />
          <Tabs />
        </NavigationContainer>
      </CheckInsProvider>
    </SafeAreaProvider>
  );
}
