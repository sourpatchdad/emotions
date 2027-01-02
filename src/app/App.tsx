import '../i18n';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme, DefaultTheme, createNavigationContainerRef, type Theme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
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
import { InPane } from '../ui/Sheet';
import { MELT, MELT_EASE } from '../ui/ease';
import { RAIL, useFrame } from '../ui/layout';
import { useBrowserBack } from '../ui/useBrowserBack';
import { useReduceMotion } from '../ui/useReduceMotion';
import { Page } from './Page';
import { BesideContext, ShellContext, type CameFrom, type Shell } from './shell';

type TabNames = { CheckIn: undefined; Journal: undefined; Patterns: undefined };

const Tab = createBottomTabNavigator<TabNames>();
const navigation = createNavigationContainerRef<TabNames>();

function navTheme(p: Palette): Theme {
  const base = p.scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: { ...base.colors, primary: p.ink, background: p.bg, card: p.bg, text: p.ink, border: p.hair, notification: p.danger },
  };
}

function Tabs() {
  const p = usePalette();
  const { t } = useTranslation();
  const { wide, tablet, list } = useFrame();
  /** The past day the journal asked to check in for, and how many times it has asked. */
  const [ask, setAsk] = useState<{ day: string | null; visit: number }>({ day: null, visit: 0 });
  /** Taps on the Check in tab while it is already open. */
  const [reset, setReset] = useState(0);
  /** The same for the other two, which go to their top. */
  const [again, setAgain] = useState({ Journal: 0, Patterns: 0 });
  const toTop = (name: keyof typeof again) => ({ navigation: here }: { navigation: { isFocused: () => boolean } }) => ({
    tabPress: () => {
      if (here.isFocused()) setAgain((was) => ({ ...was, [name]: was[name] + 1 }));
    },
  });
  const [settings, setSettings] = useState(false);
  const [entry, setEntry] = useState<{ id: string; edit: boolean; /** Opened from the journal's list, where a tablet keeps it beside the list. */ inJournal: boolean } | null>(null);
  const [sharing, setSharing] = useState<{ ids?: readonly string[]; what?: string } | null>(null);
  const [asked, setAsked] = useState<{ filter: Filter; visit: number; from?: CameFrom }>({ filter: {}, visit: 0 });
  /** The tab in front. */
  const [tab, setTab] = useState<string>('CheckIn');
  /** Set by a check-in with changes that are not saved: asks about them, and then goes on. */
  const first = useRef<((then: () => void) => void) | null>(null);
  /** What waits until that one has closed, and what was discarded is gone. */
  const [waiting, setWaiting] = useState<(() => void) | null>(null);
  useEffect(() => {
    waiting?.();
  }, [waiting]);
  const visits = useRef(0);
  /** How many other tabs Back can return to. Each is there once, so there are never more than two. */
  const [tabsBehind, setTabsBehind] = useState(0);
  useBrowserBack(tabsBehind > 0, 'tab', navigation.goBack);
  useBrowserBack(tabsBehind > 1, 'tab', navigation.goBack);

  const go = useCallback((name: keyof TabNames) => {
    if (navigation.isReady()) navigation.navigate(name);
  }, []);

  const shell = useMemo<Shell>(() => {
    const settled = (next: () => void) => {
      if (!first.current) return next();
      first.current(() => {
        setEntry(null);
        setWaiting(() => next);
      });
    };
    return {
      openSettings: () => setSettings(true),
      openCheckIn: (id, how) =>
        settled(() => setEntry({ id, edit: how?.edit ?? false, inJournal: navigation.isReady() && navigation.getCurrentRoute()?.name === 'Journal' })),
      checkInOn: (day) => {
        setAsk({ day: day === dayKey(new Date()) ? null : day, visit: ++visits.current });
        go('CheckIn');
      },
      showInJournal: (filter, from) =>
        settled(() => {
          setEntry(null);
          setAsked({ filter, from, visit: ++visits.current });
          go('Journal');
        }),
      openPatterns: () => {
        const state = navigation.getRootState();
        const last = state?.history?.at(-2) as { key?: string } | undefined;
        // Going back rather than there again, so the browser's Back does not return to what was just left.
        if (Platform.OS === 'web' && state?.routes.some((r) => r.key === last?.key && r.name === 'Patterns')) navigation.goBack();
        else go('Patterns');
      },
      share: (ids, what) => setSharing({ ids, what }),
    };
  }, [go]);
  const beside = tablet && entry?.inJournal ? entry.id : null;

  const close = useCallback(() => setEntry(null), []);
  const insets = useSafeAreaInsets();

  const still = useReduceMotion();
  const bar = (backgroundColor: string) =>
    wide ? { backgroundColor, borderRightColor: p.hair, width: RAIL, minWidth: RAIL, paddingTop: space.xl } : { backgroundColor, borderTopColor: p.hair };

  return (
    <ShellContext.Provider value={shell}>
      <BesideContext.Provider value={beside}>
      <Tab.Navigator
        // A browser would take the last page away at once, before the next one has come in over it.
        detachInactiveScreens={Platform.OS !== 'web'}
        // In a browser Back returns to the tab one came from. A phone's own back is as it was.
        backBehavior={Platform.OS === 'web' ? 'history' : 'firstRoute'}
        screenListeners={({ route }) => ({
          focus: () => setTab(route.name),
          ...(Platform.OS === 'web' ? { state: (e) => setTabsBehind(((e.data.state as { history?: unknown[] } | undefined)?.history?.length ?? 1) - 1) } : null),
        })}
        screenLayout={({ children, route }) => <Page ground={route.name !== 'CheckIn' ? p.ground : p.bg}>{children}</Page>}
        screenOptions={{
          headerShown: false,
          // One page melts into the next, and the paper between them never shows through. In a browser, Page does it.
          // The paper of each page is its own, or it would cover the last page before the next one is there.
          sceneStyle: Platform.OS === 'web' ? { backgroundColor: 'transparent' } : undefined,
          animation: still || Platform.OS === 'web' ? 'none' : 'fade',
          transitionSpec: { animation: 'timing', config: { duration: MELT, easing: MELT_EASE } },
          sceneStyleInterpolator: ({ current }) => ({ sceneStyle: { opacity: current.progress.interpolate({ inputRange: [-1, -0.5, 0, 0.5, 1], outputRange: [0, 0.75, 1, 0.75, 0] }) } }),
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
          listeners={toTop('Journal')}
          options={{
            title: t('tabs.journal'),
            // The bar stands on the journal's own ground.
            tabBarStyle: bar(p.ground),
            tabBarIcon: ({ color, size }) => <BookIcon color={color} size={size} />,
          }}
        >
          {() => <JournalScreen asked={asked.filter} from={asked.from} visit={asked.visit} again={again.Journal} />}
        </Tab.Screen>
        <Tab.Screen
          name="Patterns"
          listeners={toTop('Patterns')}
          options={{ title: t('tabs.patterns'), tabBarStyle: bar(p.ground), tabBarIcon: ({ color, size }) => <PatternsIcon color={color} size={size} /> }}
        >
          {() => <PatternsScreen again={again.Patterns} />}
        </Tab.Screen>
      </Tab.Navigator>
      {/* The same check-in beside the list or over it, so turning a tablet or dividing its screen loses nothing typed in it. */}
      <View style={beside ? [styles.pane, { left: RAIL + list, paddingTop: insets.top }, tab !== 'Journal' && styles.away] : styles.over}>
        <InPane.Provider value={beside !== null}>
          <EntrySheet id={entry?.id ?? null} edit={entry?.edit} onClose={close} first={beside ? first : undefined} />
        </InPane.Provider>
      </View>
      <ShareSheet visible={sharing !== null} ids={sharing?.ids} what={sharing?.what} onClose={() => setSharing(null)} />
      <SettingsSheet visible={settings} onClose={() => setSettings(false)} />
    </BesideContext.Provider>
    </ShellContext.Provider>
  );
}

const styles = StyleSheet.create({
  pane: { position: 'absolute', top: 0, right: 0, bottom: 0 },
  away: { display: 'none' },
  // A page over the screen needs no place of its own.
  over: { position: 'absolute' },
});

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
