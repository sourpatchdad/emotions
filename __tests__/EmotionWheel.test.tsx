import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Animated } from 'react-native';

// Pre-bind the dimensions hook to a stable value so test renders don't depend
// on a real Dimensions module (which jest-expo lazy-loads and tears down mid-test).
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 2, fontScale: 1 }),
}));

import EmotionWheel, { buildSegments, colorAt, labelColorOn } from '../src/features/wheel/EmotionWheel';
import { EMOTIONS } from '../src/domain/vocabulary/emotions';
import { getEmotions } from '../src/domain/vocabulary/lookup';
import { dark, light } from '../src/theme';

describe('EmotionWheel', () => {
  it('renders without crashing', () => {
    let tree: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      tree = TestRenderer.create(
        <EmotionWheel
          emotions={EMOTIONS}
          palette={light}
          layout={{ width: 360, height: 360, scale: 0.77 }}
          a11y={{ label: 'Feelings wheel', hint: 'hint', value: (r, n) => `${r}: ${n}` }}
          direction="inside-out"
          selections={{ core: null, nuance: null, symptom: null }}
          stage="core"
          onPick={() => {}}
          onDeselect={() => {}}
          onHover={() => {}}
        />,
      );
    });
    expect(tree?.toJSON()).toBeTruthy();
    act(() => {
      tree?.unmount();
    });
  });

  it('shares no element ids between two wheels, so neither reads the other\'s labels', () => {
    const wheel = (
      <EmotionWheel
        emotions={EMOTIONS}
        palette={light}
        layout={{ width: 360, height: 360, scale: 0.77 }}
        a11y={{ label: 'Feelings wheel', hint: 'hint', value: (r, n) => `${r}: ${n}` }}
        direction="inside-out"
        selections={{ core: null, nuance: null, symptom: null }}
        stage="core"
        onPick={() => {}}
        onDeselect={() => {}}
        onHover={() => {}}
      />
    );
    let tree: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      tree = TestRenderer.create(<>{wheel}{wheel}</>);
    });
    const [a, b] = tree!.root.findAllByType(EmotionWheel).map(
      (w) => new Set(w.findAll((n) => typeof n.props.id === 'string').map((n) => n.props.id as string)),
    );
    expect(a.size).toBeGreaterThan(1);
    expect([...a].filter((id) => b.has(id))).toEqual([]);
    act(() => tree?.unmount());
  });

  it('renders a finished selection in dark mode', () => {
    let tree: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      tree = TestRenderer.create(
        <EmotionWheel
          emotions={getEmotions('es')}
          palette={dark}
          layout={{ width: 390, height: 470, scale: 1 }}
          a11y={{ label: 'Rueda', hint: 'hint', value: (r, n) => `${r}: ${n}` }}
          direction="outside-in"
          selections={{ core: 0, nuance: 0, symptom: 0 }}
          stage="done"
          onPick={() => {}}
          onDeselect={() => {}}
          onHover={() => {}}
        />,
      );
    });
    expect(tree?.toJSON()).toBeTruthy();
    act(() => tree?.unmount());
  });

  it('moves in both directions from the starting point and activates the announced choice', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    const pick = jest.fn();
    const hover = jest.fn();
    act(() => {
      tree = TestRenderer.create(
        <EmotionWheel
          emotions={EMOTIONS}
          palette={light}
          layout={{ width: 375, height: 470, scale: 1 }}
          a11y={{ label: 'Wheel', hint: 'hint', value: (_, name) => name }}
          direction="inside-out"
          selections={{ core: null, nuance: null, symptom: null }}
          stage="core"
          onPick={pick}
          onDeselect={() => {}}
          onHover={hover}
        />,
      );
    });
    const control = () => tree.root.findByProps({ accessibilityRole: 'adjustable' });
    const action = (actionName: string) => act(() => {
      control().props.onAccessibilityAction({ nativeEvent: { actionName } });
    });
    try {
      action('decrement');
      const last = EMOTIONS[EMOTIONS.length - 1];
      expect(control().props.accessibilityValue.text).toBe(last.name);
      action('increment');
      expect(control().props.accessibilityValue.text).toBe(EMOTIONS[0].name);
      expect(hover).toHaveBeenLastCalledWith('core', expect.objectContaining({ id: EMOTIONS[0].id }));
      expect(pick).not.toHaveBeenCalled();
      action('activate');
      expect(pick).toHaveBeenCalledWith('core', expect.objectContaining({ id: EMOTIONS[0].id }));
    } finally {
      act(() => tree.unmount());
    }
  });

  it.each([true, false])('describes a word that is held, and picks it only on a tap (stays after: %s)', (stays) => {
    jest.useFakeTimers();
    const pick = jest.fn();
    const hover = jest.fn();
    const measure = jest.requireActual('@react-native/jest-preset/jest/MockNativeMethods').default.measureInWindow as jest.Mock;
    measure.mockImplementation((cb: (...n: number[]) => void) => cb(0, 0, 375, 470));
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <EmotionWheel
          emotions={EMOTIONS}
          palette={light}
          layout={{ width: 375, height: 470, scale: 1 }}
          a11y={{ label: 'Wheel', hint: 'hint', value: (_, name) => name }}
          direction="inside-out"
          selections={{ core: null, nuance: null, symptom: null }}
          stage="core"
          onPick={pick}
          onDeselect={() => {}}
          onHover={hover}
          holdStays={stays}
        />,
      );
    });
    const wheel = () => tree.root.findAll((n) => typeof n.props.onResponderGrant === 'function')[0].props;
    const at = { pageX: 187, pageY: 335 };
    const point = {
      touchActive: true, startPageX: at.pageX, startPageY: at.pageY, startTimeStamp: 0,
      currentPageX: at.pageX, currentPageY: at.pageY, currentTimeStamp: 0,
      previousPageX: at.pageX, previousPageY: at.pageY, previousTimeStamp: 0,
    };
    // Straight up from the hub, in the core ring.
    const touch = {
      nativeEvent: { ...at, touches: [], changedTouches: [], timestamp: 0 },
      touchHistory: { touchBank: [point], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: 0 },
    };
    try {
      act(() => {
        wheel().onResponderGrant(touch);
        jest.advanceTimersByTime(500);
      });
      expect(hover).toHaveBeenLastCalledWith('core', expect.objectContaining({ blurb: EMOTIONS[0].blurb }));
      act(() => wheel().onResponderRelease(touch));
      expect(pick).not.toHaveBeenCalled();
      expect(hover).toHaveBeenCalledTimes(stays ? 1 : 2);
      // The next touch lets it go, and a quick one picks.
      act(() => {
        wheel().onResponderGrant(touch);
        wheel().onResponderRelease(touch);
      });
      expect(hover).toHaveBeenLastCalledWith('core', null);
      expect(pick).toHaveBeenCalledWith('core', expect.objectContaining({ id: EMOTIONS[0].id }));
    } finally {
      act(() => tree.unmount());
      measure.mockReset();
      jest.useRealTimers();
    }
  });

  it('keeps every label facing the same way on the dial while the wheel turns', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <EmotionWheel
          emotions={EMOTIONS}
          palette={light}
          layout={{ width: 375, height: 470, scale: 1 }}
          a11y={{ label: 'Wheel', hint: 'hint', value: (_, name) => name }}
          direction="inside-out"
          selections={{ core: null, nuance: null, symptom: null }}
          stage="core"
          onPick={() => {}}
          onDeselect={() => {}}
          onHover={() => {}}
        />,
      );
    });
    const turns = () =>
      tree.root
        .findAll((n) => typeof n.props.transform === 'string' && n.props.transform.startsWith('rotate('))
        .map((n) => n.props.transform);
    const before = turns();
    expect(before.length).toBeGreaterThan(20);
    // Half way round the outer ring carries labels across the top.
    for (let i = 0; i < 24; i++) {
      act(() => {
        tree.root
          .findByProps({ accessibilityRole: 'adjustable' })
          .props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } });
      });
    }
    expect(turns()).toEqual(before);
    act(() => tree.unmount());
  });

  it('prints feelings and body signals the same way at every step of a pick', () => {
    const wheel = (stage: 'core' | 'nuance' | 'symptom', core: number | null, nuance: number | null) => (
      <EmotionWheel
        emotions={EMOTIONS}
        palette={light}
        layout={{ width: 320, height: 291, scale: 0.62 }}
        a11y={{ label: 'Wheel', hint: 'hint', value: (_, name) => name }}
        direction="inside-out"
        selections={{ core, nuance, symptom: null }}
        stage={stage}
        onPick={() => {}}
        onDeselect={() => {}}
        onHover={() => {}}
      />
    );
    // Words along the arc are the only ones set on a path, and only core names are.
    const curved = () =>
      tree.root
        .findAll((n) => typeof n.props.href === 'string' && typeof n.props.children === 'string')
        .map((n) => n.props.children as string);
    const cores = EMOTIONS.map((e) => e.name);
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => { tree = TestRenderer.create(wheel('core', null, null)); });
    expect(curved().filter((w) => !cores.includes(w))).toEqual([]);
    act(() => tree.update(wheel('nuance', 0, null)));
    expect(curved().filter((w) => !cores.includes(w))).toEqual([]);
    act(() => tree.unmount());
    act(() => { tree = TestRenderer.create(wheel('symptom', 0, 0)); });
    expect(curved().filter((w) => !cores.includes(w))).toEqual([]);
    act(() => tree.unmount());
  });

  it('turns a free wheel only when the next choices are off screen', () => {
    const built = buildSegments(EMOTIONS);
    const spring = jest.spyOn(Animated, 'spring');
    const turns = () => spring.mock.calls.filter(([, c]) => c.toValue !== 1).map(([, c]) => c.toValue as number);
    const wheel = (nuance: number) => (
      <EmotionWheel
        emotions={EMOTIONS}
        palette={light}
        layout={{ width: 390, height: 470, scale: 1 }}
        a11y={{ label: 'Wheel', hint: 'hint', value: (_, name) => name }}
        direction="inside-out"
        selections={{ core: null, nuance: null, symptom: null }}
        stage="core"
        free={{
          choices: { ring: 'symptom', items: built.symptom.filter((s) => s.parent === nuance) },
          picked: () => false,
          opacity: () => 1,
        }}
        onPick={() => {}}
        onDeselect={() => {}}
        onHover={() => {}}
      />
    );
    const near = built.nuance.findIndex((n) => n.id === 'joy.peaceful');
    const far = built.nuance.findIndex((n) => n.id === 'anger.frustrated');
    let tree!: TestRenderer.ReactTestRenderer;
    try {
      act(() => { tree = TestRenderer.create(wheel(near)); });
      expect(turns()).toEqual([]);
      act(() => tree.update(wheel(far)));
      expect(turns()).toHaveLength(1);
      // Counterclockwise, and less than it would take to bring them to the top.
      expect(turns()[0]).toBeLessThan(0);
      expect(turns()[0]).toBeGreaterThan(built.nuance[far].identityAngle - 90);
    } finally {
      act(() => tree.unmount());
      spring.mockRestore();
    }
  });

  it('carries stable ids into segments', () => {
    const built = buildSegments(EMOTIONS);
    expect(built.core[0].id).toBe('joy');
    expect(built.nuance[0].id).toBe('joy.excited');
    expect(built.symptom[0].id).toBe('joy.excited.racing-heart');
  });

  it('goes a deeper pastel with each ring out, with dark labels that read on all of them', () => {
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ink = luminance('#1c1a18');
    for (let angle = 0; angle < 360; angle += 5) {
      const [core, nuance, symptom] = (['core', 'nuance', 'symptom'] as const).map((r) => luminance(colorAt(angle, r, false, false)));
      expect(core).toBeGreaterThan(nuance);
      expect(nuance).toBeGreaterThan(symptom);
      for (const ring of ['core', 'nuance', 'symptom'] as const) {
        for (const picked of [false, true]) {
          const fill = colorAt(angle, ring, picked, false);
          expect(labelColorOn(fill)).toBe('#1c1a18');
          expect((luminance(fill) + 0.05) / (ink + 0.05)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('picks the higher-contrast label color', () => {
    expect(labelColorOn('#f2d35b')).toBe('#1c1a18');
    expect(labelColorOn('#3b4fa0')).toBe('#ffffff');
  });
});
