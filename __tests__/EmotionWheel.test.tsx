import React from 'react';
import { AccessibilityInfo, Animated, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import TestRenderer, { act } from 'react-test-renderer';
import EmotionWheel, { type WheelProps } from '../src/features/wheel/EmotionWheel';
import { colorAt, labelColorOn } from '../src/features/wheel/wheelColors';
import { wheelWords } from '../src/features/wheel/wheelGeometry';
import { dark, light } from '../src/theme';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 2, fontScale: 1 }),
}));

const words = wheelWords('en');
const NONE: ReadonlySet<string> = new Set();
const props = (over: Partial<WheelProps> = {}): WheelProps => ({
  words,
  palette: light,
  layout: { width: 375, height: 470, scale: 1 },
  open: null,
  picked: NONE,
  onPick: jest.fn(),
  onBack: jest.fn(),
  onHold: jest.fn(),
  onTurn: jest.fn(),
  a11y: { label: 'Wheel', hint: 'hint', ring: 'Next ring', value: (s) => `${s.name}. ${s.meaning}`, did: (s, was) => `${was ? 'Removed' : 'Chosen'}. ${s.name}` },
  ...over,
});

let tree: TestRenderer.ReactTestRenderer;
const mount = (p: WheelProps) => {
  act(() => {
    tree = TestRenderer.create(<EmotionWheel {...p} />);
  });
  return p;
};
afterEach(() => act(() => tree.unmount()));

const control = () => tree.root.findByProps({ accessibilityRole: 'adjustable' });
const action = (actionName: string) => act(() => control().props.onAccessibilityAction({ nativeEvent: { actionName } }));

it.each([
  ['whole', null],
  ['opened', 'sadness'],
])('draws the %s wheel in both languages and schemes', (_, open) => {
  mount(props({ open, picked: new Set(['joy.grateful', 'body.tight-chest']) }));
  act(() => tree.update(<EmotionWheel {...props({ open, words: wheelWords('es'), palette: dark })} />));
  expect(tree.toJSON()).toBeTruthy();
});

it('shares no element ids between two wheels, so neither reads the labels of the other', () => {
  act(() => {
    tree = TestRenderer.create(
      <>
        <EmotionWheel {...props()} />
        <EmotionWheel {...props()} />
      </>,
    );
  });
  const [a, b] = tree.root
    .findAllByType(EmotionWheel)
    .map((w) => new Set(w.findAll((n) => typeof n.props.id === 'string').map((n) => n.props.id as string)));
  expect(a.size).toBeGreaterThan(1);
  expect([...a].filter((id) => b.has(id))).toEqual([]);
});

describe('with a screen reader', () => {
  it('moves both ways, reads the meaning, and picks only on activate', () => {
    const p = mount(props());
    const said = (i: number) => `${words.family[i].name}. ${words.family[i].meaning}`;
    action('decrement');
    expect(control().props.accessibilityValue.text).toBe(said(words.family.length - 1));
    action('increment');
    expect(control().props.accessibilityValue.text).toBe(said(0));
    expect(p.onTurn).toHaveBeenLastCalledWith(words.family[0]);
    expect(p.onPick).not.toHaveBeenCalled();
    action('activate');
    expect(p.onPick).toHaveBeenCalledWith('family', words.family[0].id);
  });

  it('picks the word it read, whatever is in the middle of the wheel, and reaches every ring', () => {
    const p = mount(props());
    action('increment');
    act(() => control().props.onAccessibilityTap());
    expect(p.onPick).toHaveBeenLastCalledWith('family', words.family[0].id);
    for (const ring of ['feeling', 'body', 'family']) {
      action('ring');
      expect(p.onTurn).toHaveBeenLastCalledWith(expect.objectContaining({ ring }));
    }
    expect(control().props.accessibilityActions).toEqual([{ name: 'ring', label: 'Next ring' }]);
  });

  it('says what a double tap did, and goes to the first word when there was none yet', () => {
    const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    said.mockClear();
    const feel = jest.spyOn(Haptics, 'impactAsync');
    feel.mockClear();
    const p = mount(props());
    const tap = () => act(() => control().props.onAccessibilityTap());
    tap();
    expect(p.onPick).not.toHaveBeenCalled();
    expect(p.onTurn).toHaveBeenLastCalledWith(words.family[0]);
    tap();
    expect(said).toHaveBeenLastCalledWith(`Chosen. ${words.family[0].name}`);
    expect(feel).toHaveBeenCalledTimes(1);
    // There was no room for it, which the line over the wheel says.
    act(() => tree.update(<EmotionWheel {...props({ onPick: () => false })} />));
    tap();
    expect(said).toHaveBeenCalledTimes(1);
    expect(feel).toHaveBeenCalledTimes(1);
    said.mockRestore();
  });

  it('reads every feeling of an opened family, then goes back', () => {
    const p = mount(props({ open: 'sadness' }));
    const inside = words.feeling.filter((s) => words.family[s.family].id === 'sadness');
    for (const s of inside) {
      action('increment');
      expect(p.onTurn).toHaveBeenLastCalledWith(s);
    }
    action('escape');
    expect(p.onBack).toHaveBeenCalled();
  });
});

describe('with a keyboard', () => {
  const key = (k: string) => {
    const preventDefault = jest.fn();
    act(() => control().props.onKeyDown({ key: k, preventDefault }));
    return preventDefault;
  };
  let os: jest.ReplaceProperty<typeof Platform.OS>;
  beforeEach(() => {
    os = jest.replaceProperty(Platform, 'OS', 'web');
  });
  afterEach(() => os.restore());

  it('turns with the side arrows, changes ring with up and down, and chooses with Enter', () => {
    const p = mount(props());
    key('ArrowRight');
    expect(p.onTurn).toHaveBeenLastCalledWith(expect.objectContaining({ ring: 'family' }));
    key('ArrowUp');
    expect(p.onTurn).toHaveBeenLastCalledWith(expect.objectContaining({ ring: 'feeling' }));
    key('ArrowUp');
    expect(p.onTurn).toHaveBeenLastCalledWith(expect.objectContaining({ ring: 'body' }));
    key('Enter');
    expect(p.onPick).toHaveBeenCalledWith('body', expect.stringMatching(/^body\./));
  });

  it('starts afresh the moment a family opens, before any effect has run', () => {
    const p = props();
    const said: string[] = [];
    // Reads the wheel as soon as it is drawn, the way a very quick key press finds it.
    const Early = ({ open }: { open: string | null }) => {
      React.useLayoutEffect(() => void said.push(control().props['aria-valuetext']), [open]);
      return null;
    };
    const page = (open: string | null) => (
      <>
        <EmotionWheel {...p} open={open} />
        <Early open={open} />
      </>
    );
    act(() => void (tree = TestRenderer.create(<EmotionWheel {...p} />)));
    act(() => tree.update(page(null)));
    key('ArrowRight');
    act(() => tree.update(page('sadness')));
    expect(said.at(-1)).toBe('hint');
  });

  it('leaves the keys it does not use to the browser', () => {
    mount(props());
    expect(key('Tab')).not.toHaveBeenCalled();
    expect(key('Escape')).not.toHaveBeenCalled();
    expect(key('ArrowLeft')).toHaveBeenCalled();
  });
});

describe('by touch', () => {
  const measure = jest.requireActual('@react-native/jest-preset/jest/MockNativeMethods').default.measureInWindow as jest.Mock;
  beforeEach(() => {
    jest.useFakeTimers();
    measure.mockImplementation((cb: (...n: number[]) => void) => cb(0, 0, 375, 470));
  });
  afterEach(() => {
    measure.mockReset();
    jest.useRealTimers();
  });

  const wheel = () => tree.root.findAll((n) => typeof n.props.onResponderGrant === 'function')[0].props;
  let time = 0; // Moves that carry the same time are taken for one.
  const touch = (pageX: number, pageY: number, from = { pageX, pageY }) => {
    time += 1;
    const point = {
      touchActive: true, startPageX: from.pageX, startPageY: from.pageY, startTimeStamp: 0,
      currentPageX: pageX, currentPageY: pageY, currentTimeStamp: time,
      previousPageX: from.pageX, previousPageY: from.pageY, previousTimeStamp: 0,
    };
    return {
      nativeEvent: { pageX, pageY, touches: [], changedTouches: [], timestamp: 0 },
      touchHistory: { touchBank: [point], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: time },
    };
  };
  // Straight up from the hub, in the ring of families.
  const top = [187, 310] as const;

  it('explains a word that is held, and picks on a tap', () => {
    const p = mount(props());
    act(() => {
      wheel().onResponderGrant(touch(...top));
      jest.advanceTimersByTime(500);
    });
    expect(p.onHold).toHaveBeenLastCalledWith(words.family[0]);
    act(() => wheel().onResponderRelease(touch(...top)));
    expect(p.onPick).not.toHaveBeenCalled();
    act(() => {
      wheel().onResponderGrant(touch(...top));
      wheel().onResponderRelease(touch(...top));
    });
    expect(p.onHold).toHaveBeenLastCalledWith(null);
    expect(p.onPick).toHaveBeenCalledWith('family', words.family[0].id);
  });

  it('turns under a drag, reads out the word at the top, and picks nothing', () => {
    const p = mount(props());
    act(() => wheel().onResponderGrant(touch(...top)));
    for (const [x, y] of [[200, 311], [230, 316], [260, 327], [290, 345]] as const) {
      act(() => wheel().onResponderMove(touch(x, y, { pageX: top[0], pageY: top[1] })));
    }
    act(() => wheel().onResponderRelease(touch(290, 345)));
    expect(p.onTurn).toHaveBeenCalledWith(expect.objectContaining({ ring: 'feeling' }));
    expect(p.onPick).not.toHaveBeenCalled();
  });

  it('goes on from where a caught wheel really stopped, which the phone tells a moment later', () => {
    mount(props());
    const set = jest.spyOn(Animated.Value.prototype, 'setValue');
    let tell: (at: number) => void = () => undefined;
    const stop = jest.spyOn(Animated.Value.prototype, 'stopAnimation').mockImplementation((then) => void (tell = then ?? tell));
    const move = (x: number, y: number) => act(() => wheel().onResponderMove(touch(x, y, { pageX: top[0], pageY: top[1] })));
    act(() => wheel().onResponderGrant(touch(...top)));
    move(200, 311);
    const before = set.mock.lastCall![0];
    act(() => tell(40));
    move(200, 311.5);
    expect(Math.abs(set.mock.lastCall![0] - before - 40)).toBeLessThan(1);
    stop.mockRestore();
    set.mockRestore();
  });

  it('picks nothing when a hand stops a wheel that was thrown', () => {
    const p = mount(props());
    const coast = { start: jest.fn(), stop: jest.fn(), reset: jest.fn() } as unknown as Animated.CompositeAnimation;
    const decay = jest.spyOn(Animated, 'decay').mockReturnValue(coast);
    let now = 0;
    const clock = jest.spyOn(Date, 'now').mockImplementation(() => (now += 8));
    act(() => wheel().onResponderGrant(touch(...top)));
    for (const [x, y] of [[200, 311], [230, 316], [260, 327], [290, 345]] as const) act(() => wheel().onResponderMove(touch(x, y, { pageX: top[0], pageY: top[1] })));
    act(() => wheel().onResponderRelease(touch(290, 345)));
    expect(decay).toHaveBeenCalled();
    const tap = () =>
      act(() => {
        wheel().onResponderGrant(touch(...top));
        wheel().onResponderRelease(touch(...top));
      });
    tap();
    expect(p.onPick).not.toHaveBeenCalled();
    tap();
    expect(p.onPick).toHaveBeenCalledTimes(1);
    clock.mockRestore();
    decay.mockRestore();
  });

  it('turns an opened family on a narrow phone from its first word to its last, and no further', () => {
    const layout = { width: 320, height: 299, scale: 0.636 };
    measure.mockImplementation((cb: (...n: number[]) => void) => cb(0, 0, 320, 299));
    const p = mount(props({ open: 'joy', layout }));
    const settle = () => act(() => jest.advanceTimersByTime(2000));
    /** A point on the ring of feelings, in degrees from the top. */
    const spot = (degrees: number): [number, number] => {
      const a = (degrees * Math.PI) / 180;
      return [160 + 180 * Math.sin(a), 299 - 180 * Math.cos(a)];
    };
    const tapped = (degrees: number) => {
      act(() => {
        wheel().onResponderGrant(touch(...spot(degrees)));
        wheel().onResponderRelease(touch(...spot(degrees)));
      });
      return (p.onPick as jest.Mock).mock.lastCall?.[1];
    };
    const inside = words.feeling.filter((s) => s.family === 0).map((s) => s.id);
    const drag = (from: number, to: number) => {
      act(() => wheel().onResponderGrant(touch(...spot(from))));
      for (let k = 1; k <= 8; k++) act(() => wheel().onResponderMove(touch(...spot(from + ((to - from) * k) / 8), { pageX: spot(from)[0], pageY: spot(from)[1] })));
      act(() => jest.advanceTimersByTime(200));
      act(() => wheel().onResponderRelease(touch(...spot(to))));
      settle();
    };
    settle();
    expect(tapped(-38)).toBe(inside[0]);
    drag(40, -40);
    expect(tapped(38)).toBe(inside.at(-1));
    // A bar of the browser that comes or goes changes the height, and not the word it is at.
    act(() => tree.update(<EmotionWheel {...p} layout={{ ...layout, scale: 0.63 }} />));
    settle();
    expect(tapped(38)).toBe(inside.at(-1));
    drag(-40, 40);
    expect(tapped(-38)).toBe(inside[0]);
  });

  it('picks nothing from the hub', () => {
    const p = mount(props());
    act(() => {
      wheel().onResponderGrant(touch(187, 460));
      wheel().onResponderRelease(touch(187, 460));
    });
    expect(p.onPick).not.toHaveBeenCalled();
  });
});

it('keeps every label facing the same way on the dial while the wheel turns', () => {
  mount(props());
  const turns = () =>
    tree.root.findAll((n) => typeof n.props.transform === 'string' && n.props.transform.startsWith('rotate(')).map((n) => n.props.transform);
  const before = turns();
  expect(before.length).toBeGreaterThan(20);
  for (let i = 0; i < 6; i++) action('increment');
  expect(turns()).toEqual(before);
});

/** The hue of a color as the eye orders them, in degrees (OKLab). */
function hueOf(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return (Math.atan2(0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s) * 180) / Math.PI;
}

describe('color', () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  it('reads at 4.5 to 1 all the way around, picked or not', () => {
    for (let angle = 0; angle < 360; angle += 5) {
      for (const ring of ['family', 'feeling', 'body'] as const) {
        for (const picked of [false, true]) {
          const fill = colorAt(angle, ring, picked);
          expect(contrast(fill, labelColorOn(fill))).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('gives the three rings one hue at every place', () => {
    for (let angle = 0; angle < 360; angle += 5) {
      const [family, feeling, body] = (['family', 'feeling', 'body'] as const).map((ring) => hueOf(colorAt(angle, ring)));
      for (const other of [family, body]) expect({ angle, close: Math.abs(((other - feeling + 540) % 360) - 180) < 8 }).toEqual({ angle, close: true });
    }
  });
});
