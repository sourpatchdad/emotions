import React from 'react';
import { View } from 'react-native';
import { isBlending } from './blend';
import { MELT, MELT_CSS } from './ease';
import type { MeltProps } from './Melt';

type Was = { copy: HTMLElement; scroll: () => void; box: DOMRect; seen: number } | 'nothing';

const still = () => isBlending() || matchMedia('(prefers-reduced-motion: reduce)').matches;
const options: KeyframeAnimationOptions = { duration: MELT, easing: MELT_CSS, fill: 'both' };
/** Those on the page, so one that melts can settle the ones inside it. */
const all = new Set<Melt>();
let copies = 0;

/** A picture of an element as it stands. It can be neither read nor tapped, and shares no name with what it was made from. */
function copyOf(el: HTMLElement): { copy: HTMLElement; scroll: () => void } {
  const copy = el.cloneNode(true) as HTMLElement;
  const from = el.querySelectorAll<HTMLElement>('*');
  const to = copy.querySelectorAll<HTMLElement>('*');
  const names = new Map<string, string>();
  const n = ++copies;
  const scrolled: [Element, number, number][] = [];
  from.forEach((x, i) => {
    if (x.id) names.set(x.id, `${x.id}-was${n}`);
    // A copy forgets what was typed and how far something was scrolled.
    if (x instanceof HTMLTextAreaElement || x instanceof HTMLInputElement) (to[i] as HTMLInputElement).value = x.value;
    // A button is seen on its way back from being pressed, and goes on from there.
    if (x.getAttribute('role') === 'button') {
      const { opacity, transform } = getComputedStyle(x);
      Object.assign(to[i].style, { opacity, transform, transition: 'none' });
    }
    if (x.scrollLeft || x.scrollTop) scrolled.push([to[i], x.scrollLeft, x.scrollTop]);
  });
  to.forEach((x) => {
    x.removeAttribute('data-testid');
    if (x.id) x.id = names.get(x.id) ?? '';
    if (names.size === 0 || !(x instanceof SVGElement)) return;
    for (const a of [...(x as SVGElement).attributes]) {
      const said = a.value.match(/^(?:url\()?["']?#([^"')]+)/)?.[1];
      if (said && names.has(said)) a.value = a.value.replace(said, names.get(said)!);
    }
  });
  copy.querySelectorAll('[data-was]').forEach((x) => x.remove());
  copy.setAttribute('data-was', '');
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  return { copy, scroll: () => scrolled.forEach(([x, left, top]) => x.scrollTo({ left, top, behavior: 'instant' })) };
}

/**
 * One thing melts into the next. What was there stays where it stood, as a picture of itself, and goes as gently as the next
 * thing comes. The two always add up to one whole, so nothing dims between them, and what is on both does not seem to change.
 */
export class Melt extends React.Component<MeltProps> {
  private outer = React.createRef<React.ComponentRef<typeof View>>();
  private inner = React.createRef<React.ComponentRef<typeof View>>();
  private coming: Animation | null = null;
  private going = new Set<HTMLElement>();

  private el = (ref: React.RefObject<unknown>) => ref.current as HTMLElement;

  componentDidMount() {
    all.add(this);
  }

  componentWillUnmount() {
    all.delete(this);
    this.settle();
  }

  getSnapshotBeforeUpdate(before: MeltProps): Was | null {
    if (before.id === this.props.id || still()) return null;
    const el = this.el(this.inner);
    const seen = this.coming ? Number(getComputedStyle(el).opacity) : 1;
    const box = el.getBoundingClientRect();
    // Nobody has seen it yet, and what takes its place is on its way in already.
    if (seen < 0.01) return null;
    return box.width === 0 || box.height === 0 ? 'nothing' : { ...copyOf(el), box, seen };
  }

  componentDidUpdate(before: MeltProps, _: unknown, was: Was | null) {
    if (before.id === this.props.id) return;
    this.props.onTurn?.();
    if (still()) return this.settle();
    if (!was) return;
    const outer = this.el(this.outer);
    const inner = this.el(this.inner);
    for (const other of all) if (other !== this && inner.contains(other.el(other.outer))) other.settle();
    // Changed again on the way: all of them go on from where they are.
    for (const old of this.going) this.leave(old, Number(getComputedStyle(old).opacity));
    outer.style.isolation = 'isolate';
    if (was !== 'nothing') {
      const { copy, scroll, box, seen } = was;
      copy.style.cssText += `;position:absolute;margin:0;box-sizing:border-box;max-width:none;flex:none;top:0;left:0;width:${box.width}px;height:${box.height}px;pointer-events:none;mix-blend-mode:plus-lighter`;
      outer.append(copy);
      scroll();
      this.going.add(copy);
      this.leave(copy, seen);
      const place = () => {
        const now = copy.getBoundingClientRect();
        copy.style.top = `${parseFloat(copy.style.top) + box.top - now.top}px`;
        copy.style.left = `${parseFloat(copy.style.left) + box.left - now.left}px`;
      };
      place();
      // Again once everything around it has found its place, and still before anyone sees it.
      queueMicrotask(place);
    }
    inner.style.mixBlendMode = 'plus-lighter';
    this.coming?.cancel();
    const coming = (this.coming = inner.animate([{ opacity: 0 }, { opacity: 1 }], options));
    coming.onfinish = () => {
      if (this.coming === coming) this.settle();
    };
  }

  private leave(el: HTMLElement, from: number) {
    const before = el.getAnimations();
    el.animate([{ opacity: from }, { opacity: 0 }], options);
    before.forEach((a) => a.cancel());
  }

  /** What is here now is simply here. */
  settle() {
    this.going.forEach((x) => x.remove());
    this.going.clear();
    this.coming?.cancel();
    this.coming = null;
    const outer = this.outer.current as unknown as HTMLElement | null;
    if (outer) outer.style.isolation = '';
    const inner = this.inner.current as unknown as HTMLElement | null;
    if (inner) inner.style.mixBlendMode = '';
  }

  render() {
    const { style, inner, children } = this.props;
    return (
      <View ref={this.outer} style={style}>
        <View ref={this.inner} style={inner}>
          {children}
        </View>
      </View>
    );
  }
}
