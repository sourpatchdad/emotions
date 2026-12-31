import '../i18n';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme, DefaultTheme, createNavigationContainerRef, useIsFocused, type Theme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Jost_400Regular } from '@expo-google-fonts/jost/400Regular';
import { Jost_600SemiBold } from '@expo-google-fonts/jost/600SemiBold';
import { Karla_400Regular } from '@expo-google-fonts/karla/400Regular';
import { Karla_500Medium } from '@expo-google-fonts/karla/500Medium';
import { Karla_600SemiBold } from '@expo-google-fonts/karla/600SemiBold';
import { useTranslation } from 'react-i18next';
import { dayKey } from '../domain/dates';
import type { Filter } from '../domain/filter';
import { clearCopies } from '../features/backup/files';
import CheckInScreen from '../features/checkin/CheckInScreen';
import JournalScreen from '../features/journal/JournalScreen';
import { EntrySheet } from '../features/journal/EntrySheet';
import PatternsScreen from '../features/patterns/PatternsScreen';
import { SettingsSheet } from '../features/settings/SettingsSheet';
import { ShareSheet } from '../features/sharing/ShareSheet';
// Sets how a daily reminder behaves when it arrives while the app is open.
import '../settings/reminders';
import { CheckInsProvider } from '../storage';
import { space, type, usePalette, type Palette } from '../theme';
import { BookIcon, PatternsIcon, WheelIcon } from '../ui/Icons';
import { SafeEdges } from '../ui/SafeEdges';
import { TopStrip } from '../ui/TopStrip';
import { Fade } from '../ui/Fade';
import { EASE, FADE } from '../ui/ease';
import { RAIL, useFrame } from '../ui/layout';
import { useBrowserBack } from '../ui/useBrowserBack';
import { useReduceMotion } from '../ui/useReduceMotion';
import { InFrontContext, ShellContext, type CameFrom, type Shell } from './shell';

type TabNames = { CheckIn: undefined; Journal: undefined; Patterns: undefined };

/** How long a page takes to go before the next one is there. */
const LEAVE = 180;

const Tab = createBottomTabNavigator<TabNames>();
const navigation = createNavigationContainerRef<TabNames>();

function navTheme(p: Palette): Theme {
  const base = p.scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: { ...base.colors, primary: p.ink, background: p.bg, card: p.bg, text: p.ink, border: p.hair, notification: p.danger },
  };
}

/** The web leaves a page behind another tab in reach of the Tab key. This takes it out until it is back. */
function Page({ ground, first, children }: { ground: string; first: boolean; children: React.ReactNode }) {
  const here = useIsFocused();
  /** Out of sight once it has faded. */
  const [away, setAway] = useState(!here);
  if (here && away) setAway(false);
  if (Platform.OS !== 'web') return children;
  return (
    <InFrontContext.Provider value={here}>
      <View aria-hidden={!here} style={[styles.page, { pointerEvents: here ? 'auto' : 'none' }, away && styles.away]}>
        <Fade shown={here} arrives={!first} ms={here ? FADE : LEAVE} wait={here ? LEAVE / 2 : 0} onDone={() => setAway(!here)} style={styles.page}>{children}</Fade>
        <TopStrip color={ground} />
      </View>
    </InFrontContext.Provider>
  );
}

function Tabs() {
  const p = usePalette();
  const { t } = useTranslation();
  const { wide } = useFrame();
  /** The past day the journal asked to check in for, and how many times it has asked. */
  const [ask, setAsk] = useState<{ day: string | null; visit: number }>({ day: null, visit: 0 });
  /** Taps on the Check in tab while it is already open. */
  const [reset, setReset] = useState(0);
  const [settings, setSettings] = useState(false);
  const [entry, setEntry] = useState<{ id: string; edit: boolean } | null>(null);
  const [sharing, setSharing] = useState<{ ids?: readonly string[]; what?: string } | null>(null);
  const [asked, setAsked] = useState<{ filter: Filter; visit: number; from?: CameFrom }>({ filter: {}, visit: 0 });
  const visits = useRef(0);
  /** How many other tabs Back can return to. Each is there once, so there are never more than two. */
  const [tabsBehind, setTabsBehind] = useState(0);
  useBrowserBack(tabsBehind > 0, 'tab', navigation.goBack);
  useBrowserBack(tabsBehind > 1, 'tab', navigation.goBack);

  const go = useCallback((name: keyof TabNames) => {
    if (navigation.isReady()) navigation.navigate(name);
  }, []);

  const shell = useMemo<Shell>(
    () => ({
      openSettings: () => setSettings(true),
      openCheckIn: (id, how) => setEntry({ id, edit: how?.edit ?? false }),
      checkInOn: (day) => {
        setAsk({ day: day === dayKey(new Date()) ? null : day, visit: ++visits.current });
        go('CheckIn');
      },
      showInJournal: (filter, from) => {
        setEntry(null);
        setAsked({ filter, from, visit: ++visits.current });
        go('Journal');
      },
      openPatterns: () => {
        const state = navigation.getRootState();
        const last = state?.history?.at(-2) as { key?: string } | undefined;
        // Going back rather than there again, so the browser's Back does not return to what was just left.
        if (Platform.OS === 'web' && state?.routes.some((r) => r.key === last?.key && r.name === 'Patterns')) navigation.goBack();
        else go('Patterns');
      },
      share: (ids, what) => setSharing({ ids, what }),
    }),
    [go],
  );

  const still = useReduceMotion();
  const bar = (backgroundColor: string) =>
    wide ? { backgroundColor, borderRightColor: p.hair, width: RAIL, minWidth: RAIL, paddingTop: space.xl } : { backgroundColor, borderTopColor: p.hair };

  return (
    <ShellContext.Provider value={shell}>
      <Tab.Navigator
        // In a browser Back returns to the tab one came from. A phone's own back is as it was.
        backBehavior={Platform.OS === 'web' ? 'history' : 'firstRoute'}
        screenListeners={
          Platform.OS === 'web' ? { state: (e) => setTabsBehind(((e.data.state as { history?: unknown[] } | undefined)?.history?.length ?? 1) - 1) } : undefined
        }
        screenLayout={({ children, route }) => <Page first={route.name === 'CheckIn'} ground={route.name !== 'CheckIn' ? p.ground : p.bg}>{children}</Page>}
        screenOptions={{
          headerShown: false,
          // One page has gone before the next one comes, as inside each of them. In a browser, Page does it.
          animation: still || Platform.OS === 'web' ? 'none' : 'fade',
          transitionSpec: { animation: 'timing', config: { duration: 360, easing: EASE } },
          sceneStyleInterpolator: ({ current }) => ({ sceneStyle: { opacity: current.progress.interpolate({ inputRange: [-1, -0.5, 0, 0.5, 1], outputRange: [0, 0, 1, 0, 0] }) } }),
          tabBarPosition: wide ? 'left' : 'bottom',
          tabBarVariant: wide ? 'material' : 'uikit',
          tabBarLabelPosition: 'below-icon',
          tabBarActiveTintColor: p.ink,
          tabBarInactiveTintColor: p.inkSoft,
          tabBarActiveBackgroundColor: wide ? p.surface : undefined,
          tabBarStyle: bar(p.bg),
          tabBarIconSize: space.xl,
          tabBarLabelStyle: type.tabLabel,
        }}
      >
        <Tab.Screen
          name="CheckIn"
          listeners={({ navigation: here }) => ({
            tabPress: () => {
              if (here.isFocused()) setReset((n) => n + 1);
            },
          })}
          options={{ title: t('tabs.checkIn'), tabBarIcon: ({ color, size }) => <WheelIcon color={color} size={size} /> }}
        >
          {({ navigation: here }) => <CheckInScreen day={ask.day} visit={ask.visit} reset={reset} onScreen={here.isFocused} />}
        </Tab.Screen>
        <Tab.Screen
          name="Journal"
          options={{
            title: t('tabs.journal'),
            // The bar stands on the journal's own ground.
            tabBarStyle: bar(p.ground),
            tabBarIcon: ({ color, size }) => <BookIcon color={color} size={size} />,
          }}
        >
          {() => <JournalScreen asked={asked.filter} from={asked.from} visit={asked.visit} />}
        </Tab.Screen>
        <Tab.Screen
          name="Patterns"
          component={PatternsScreen}
          options={{ title: t('tabs.patterns'), tabBarStyle: bar(p.ground), tabBarIcon: ({ color, size }) => <PatternsIcon color={color} size={size} /> }}
        />
      </Tab.Navigator>
      <EntrySheet id={entry?.id ?? null} edit={entry?.edit} onClose={() => setEntry(null)} />
      <ShareSheet visible={sharing !== null} ids={sharing?.ids} what={sharing?.what} onClose={() => setSharing(null)} />
      <SettingsSheet visible={settings} onClose={() => setSettings(false)} />
    </ShellContext.Provider>
  );
}

export default function App() {
  useEffect(clearCopies, []);
  const p = usePalette();
  const [fontsLoaded, fontError] = useFonts({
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
          <NavigationContainer ref={navigation} theme={navTheme(p)}>
            <StatusBar style={p.scheme === 'dark' ? 'light' : 'dark'} />
            <Tabs />
          </NavigationContainer>
        </CheckInsProvider>
      </SafeEdges>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  // Out of reach, but still as far down the page as it was left.
  away: { visibility: 'hidden' } as object,
});
