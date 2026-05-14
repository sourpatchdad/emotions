import React, { useMemo, useState } from 'react';
import { Pressable, SafeAreaView, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import EmotionWheel, { buildSegments, type SegmentData } from './components/EmotionWheel';
import { EMOTIONS } from './src/data/emotions';

type Ring = 'core' | 'nuance' | 'symptom';
type Direction = 'inside-out' | 'outside-in';
type Stage = 'core' | 'nuance' | 'symptom' | 'done';
type Selections = { core: number | null; nuance: number | null; symptom: number | null };

export default function App() {
  const { width: screenWidth } = useWindowDimensions();
  const wheelHeight = screenWidth * 0.6;
  const [direction, setDirection] = useState<Direction>('inside-out');
  const [selections, setSelections] = useState<Selections>({ core: null, nuance: null, symptom: null });
  const [hover, setHover] = useState<{ ring: Ring; seg: SegmentData } | null>(null);
  const [rotation, setRotation] = useState(0);
  const [logged, setLogged] = useState(false);

  // Derive stage (what ring is "active") from direction + selections
  const stage: Stage = useMemo(() => {
    if (direction === 'inside-out') {
      if (selections.core == null) return 'core';
      if (selections.nuance == null) return 'nuance';
      if (selections.symptom == null) return 'symptom';
      return 'done';
    } else {
      if (selections.symptom == null) return 'symptom';
      if (selections.nuance == null) return 'nuance';
      if (selections.core == null) return 'core';
      return 'done';
    }
  }, [direction, selections]);

  const segsBuilt = useMemo(() => buildSegments(EMOTIONS), []);

  // Top panel content — hover (if any) else most-recent selection.
  const focus = useMemo<{ ring: Ring; seg: SegmentData } | null>(() => {
    if (hover && hover.seg) return { ring: hover.ring, seg: hover.seg };
    if (direction === 'inside-out') {
      if (selections.symptom != null) return { ring: 'symptom', seg: segsBuilt.symptom[selections.symptom] };
      if (selections.nuance != null) return { ring: 'nuance', seg: segsBuilt.nuance[selections.nuance] };
      if (selections.core != null) return { ring: 'core', seg: segsBuilt.core[selections.core] };
    } else {
      if (selections.core != null) return { ring: 'core', seg: segsBuilt.core[selections.core] };
      if (selections.nuance != null) return { ring: 'nuance', seg: segsBuilt.nuance[selections.nuance] };
      if (selections.symptom != null) return { ring: 'symptom', seg: segsBuilt.symptom[selections.symptom] };
    }
    return null;
  }, [hover, selections, direction, segsBuilt]);

  function onPick(ringName: string, seg: SegmentData) {
    setSelections((s) => {
      const next = { ...s };
      if (ringName === 'core') next.core = seg.idx;
      if (ringName === 'nuance') next.nuance = seg.globalIdx ?? seg.idx;
      if (ringName === 'symptom') next.symptom = seg.globalIdx ?? seg.idx;
      return next;
    });
    setHover(null);
  }

  function onHover(ringName: string, seg: SegmentData | null) {
    if (seg == null) {
      setHover(null);
    } else {
      setHover({ ring: ringName as Ring, seg });
    }
  }

  function reset() {
    setSelections({ core: null, nuance: null, symptom: null });
    setHover(null);
    setLogged(false);
  }

  function back() {
    setSelections((s) => {
      const n = { ...s };
      if (direction === 'inside-out') {
        if (n.symptom != null) n.symptom = null;
        else if (n.nuance != null) n.nuance = null;
        else if (n.core != null) n.core = null;
      } else {
        if (n.core != null) n.core = null;
        else if (n.nuance != null) n.nuance = null;
        else if (n.symptom != null) n.symptom = null;
      }
      return n;
    });
    setLogged(false);
  }

  const isDone = stage === 'done';

  // Top panel text
  let topLabel = '';
  let topBlurb = '';
  let topKicker = '';
  if (focus) {
    topLabel = focus.seg.name;
    topBlurb = focus.seg.blurb || '';
    topKicker =
      focus.ring === 'core' ? 'Core emotion' : focus.ring === 'nuance' ? 'Nuanced feeling' : 'Body signal';
  } else {
    if (direction === 'inside-out') {
      topLabel = 'How do you feel?';
      topBlurb = 'Tap a core emotion to begin. You can spin the wheel by dragging.';
      topKicker = 'Start inside';
    } else {
      topLabel = 'What do you notice in your body?';
      topBlurb = 'Tap a body signal on the outer ring. You can spin the wheel by dragging.';
      topKicker = 'Start outside';
    }
  }

  // Breadcrumb of chosen labels for the "done" state
  const crumb = {
    core: selections.core != null ? segsBuilt.core[selections.core].name : null,
    nuance: selections.nuance != null ? segsBuilt.nuance[selections.nuance].name : null,
    symptom: selections.symptom != null ? segsBuilt.symptom[selections.symptom].name : null,
  };

  const hasAnySelection =
    selections.core != null || selections.nuance != null || selections.symptom != null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
      <StatusBar style="auto" />

      {/* Direction toggle */}
      <View style={{ flexDirection: 'row', justifyContent: 'center', paddingTop: 12, paddingHorizontal: 16, gap: 8 }}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: direction === 'inside-out' }}
          onPress={() => {
            setDirection('inside-out');
            reset();
          }}
          style={{
            paddingVertical: 8,
            paddingHorizontal: 14,
            borderRadius: 999,
            backgroundColor: direction === 'inside-out' ? '#1c1a18' : 'rgba(28,26,24,0.06)',
          }}
        >
          <Text style={{ color: direction === 'inside-out' ? '#fff' : '#1c1a18', fontSize: 13, fontWeight: '500' }}>
            Start with how you feel
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: direction === 'outside-in' }}
          onPress={() => {
            setDirection('outside-in');
            reset();
          }}
          style={{
            paddingVertical: 8,
            paddingHorizontal: 14,
            borderRadius: 999,
            backgroundColor: direction === 'outside-in' ? '#1c1a18' : 'rgba(28,26,24,0.06)',
          }}
        >
          <Text style={{ color: direction === 'outside-in' ? '#fff' : '#1c1a18', fontSize: 13, fontWeight: '500' }}>
            Start with what you notice
          </Text>
        </Pressable>
      </View>

      {/* Content panel */}
      <View style={{ flex: 1, paddingHorizontal: 24, paddingVertical: 12, alignItems: 'center' }}>
        <Text style={{ fontSize: 11, letterSpacing: 1.2, color: 'rgba(28,26,24,0.55)', textTransform: 'uppercase' }}>
          {topKicker}
        </Text>
        <Text style={{ fontSize: 26, fontWeight: '600', color: '#1c1a18', marginTop: 6, textAlign: 'center' }}>
          {topLabel}
        </Text>
        <Text
          style={{
            fontSize: 14,
            color: 'rgba(28,26,24,0.65)',
            marginTop: 8,
            textAlign: 'center',
            lineHeight: 20,
          }}
        >
          {topBlurb}
        </Text>

        {isDone && (
          <View style={{ marginTop: 18, width: '100%', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <Text style={{ fontSize: 11, color: 'rgba(28,26,24,0.55)', marginRight: 6, textTransform: 'uppercase' }}>
                Feeling
              </Text>
              <Text style={{ fontSize: 14, color: '#1c1a18' }}>
                {crumb.core} · {crumb.nuance}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <Text style={{ fontSize: 11, color: 'rgba(28,26,24,0.55)', marginRight: 6, textTransform: 'uppercase' }}>
                In the body
              </Text>
              <Text style={{ fontSize: 14, color: '#1c1a18' }}>{crumb.symptom}</Text>
            </View>
            <Pressable
              onPress={() => setLogged(true)}
              disabled={logged}
              style={{
                marginTop: 14,
                paddingVertical: 10,
                paddingHorizontal: 22,
                borderRadius: 999,
                backgroundColor: logged ? 'rgba(28,26,24,0.12)' : '#1c1a18',
              }}
            >
              <Text style={{ color: logged ? '#1c1a18' : '#fff', fontSize: 14, fontWeight: '500' }}>
                {logged ? 'Logged ✓' : 'Log this'}
              </Text>
            </Pressable>
          </View>
        )}

        {/* Stage indicator + back button */}
        <View
          style={{
            marginTop: 18,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Dot
              state={
                stage === 'core' ? 'on' : selections.core != null ? 'filled' : 'off'
              }
            />
            <Dot
              state={stage === 'nuance' ? 'on' : selections.nuance != null ? 'filled' : 'off'}
            />
            <Dot
              state={stage === 'symptom' ? 'on' : selections.symptom != null ? 'filled' : 'off'}
            />
          </View>
          {hasAnySelection && !isDone && (
            <Pressable accessibilityLabel="Back" onPress={back}>
              <Text style={{ fontSize: 13, color: 'rgba(28,26,24,0.65)' }}>Back</Text>
            </Pressable>
          )}
          {isDone && (
            <Pressable accessibilityLabel="Start over" onPress={reset}>
              <Text style={{ fontSize: 13, color: 'rgba(28,26,24,0.65)' }}>Start over</Text>
            </Pressable>
          )}
        </View>
      </View>

      <View style={{ flex: 1 }} />

      {/* The wheel */}
      <View style={{ height: wheelHeight, overflow: 'hidden' }}>
        <EmotionWheel
          direction={direction}
          selections={selections}
          stage={stage}
          onPick={onPick}
          onHover={onHover}
          rotation={rotation}
          setRotation={setRotation}
        />
      </View>
    </SafeAreaView>
  );
}

function Dot({ state }: { state: 'off' | 'filled' | 'on' }) {
  const bg = state === 'on' ? '#1c1a18' : state === 'filled' ? 'rgba(28,26,24,0.45)' : 'rgba(28,26,24,0.15)';
  return <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: bg }} />;
}
