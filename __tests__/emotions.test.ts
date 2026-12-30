import { EMOTIONS } from '../src/domain/vocabulary/emotions';
import { EMOTIONS_ES } from '../src/domain/vocabulary/emotions.es';
import { findPath, getEmotions, labelFor } from '../src/domain/vocabulary/lookup';
import en from '../src/i18n/locales/en.json';
import es from '../src/i18n/locales/es.json';

const DASHES = /[\u2013\u2014]/;

function allNodes() {
  const nodes: { id: string; name: string; blurb: string }[] = [];
  for (const core of EMOTIONS) {
    nodes.push(core);
    for (const nuance of core.children) {
      nodes.push(nuance);
      nodes.push(...nuance.symptoms);
    }
  }
  return nodes;
}

function flatKeys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([key, value]) =>
    value && typeof value === 'object'
      ? flatKeys(value as object, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

function flatValues(obj: object): string[] {
  return Object.values(obj).flatMap((value) =>
    value && typeof value === 'object' ? flatValues(value as object) : [String(value)],
  );
}

describe('emotion data', () => {
  const nodes = allNodes();
  const ids = nodes.map((n) => n.id);

  it('has unique ids', () => {
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('builds ids as dotted kebab paths', () => {
    for (const core of EMOTIONS) {
      expect(core.id).toMatch(/^[a-z0-9-]+$/);
      for (const nuance of core.children) {
        expect(nuance.id.startsWith(`${core.id}.`)).toBe(true);
        for (const symptom of nuance.symptoms) {
          expect(symptom.id.startsWith(`${nuance.id}.`)).toBe(true);
        }
      }
    }
  });

  it('has a Spanish entry for every id and no extra keys', () => {
    expect(Object.keys(EMOTIONS_ES).sort()).toEqual([...ids].sort());
    for (const entry of Object.values(EMOTIONS_ES)) {
      expect(entry.name.trim()).not.toBe('');
      expect(entry.blurb.trim()).not.toBe('');
    }
  });

  it('contains no em or en dashes in either language', () => {
    const strings = [
      ...nodes.flatMap((n) => [n.name, n.blurb]),
      ...Object.values(EMOTIONS_ES).flatMap((t) => [t.name, t.blurb]),
      ...flatValues(en),
      ...flatValues(es),
    ];
    for (const s of strings) {
      expect(s).not.toMatch(DASHES);
    }
  });
});

describe('locale files', () => {
  it('es.json has exactly the keys of en.json', () => {
    expect(flatKeys(es).sort()).toEqual(flatKeys(en).sort());
  });
});

describe('lookup', () => {
  it('labels ids in each language', () => {
    expect(labelFor('joy', 'en')).toBe('Joy');
    expect(labelFor('joy', 'es')).toBe('Alegría');
    expect(labelFor('joy.grateful.warm-chest', 'es')).toBe('Pecho cálido');
    expect(labelFor('fear.anxious', 'en')).toBe('Anxious');
    expect(labelFor('not.a.real.id', 'es')).toBe('not.a.real.id');
  });

  it('returns a Spanish tree with the same shape and ids', () => {
    const tree = getEmotions('es');
    expect(tree).toBe(getEmotions('es'));
    expect(getEmotions('en')).toBe(EMOTIONS);
    expect(tree).toHaveLength(EMOTIONS.length);
    tree.forEach((core, i) => {
      const source = EMOTIONS[i];
      expect(core.id).toBe(source.id);
      expect(core.hue).toBe(source.hue);
      expect(core.name).toBe(EMOTIONS_ES[core.id].name);
      expect(core.children.map((n) => n.id)).toEqual(source.children.map((n) => n.id));
      core.children.forEach((nuance, j) => {
        expect(nuance.symptoms.map((s) => s.id)).toEqual(
          source.children[j].symptoms.map((s) => s.id),
        );
      });
    });
  });

  it('finds the English path for any id', () => {
    const path = findPath('joy.excited.racing-heart');
    expect(path?.core.name).toBe('Joy');
    expect(path?.nuance?.name).toBe('Excited');
    expect(path?.symptom?.name).toBe('Racing heart');
    expect(findPath('anger')).toEqual({ core: EMOTIONS[1] });
    expect(findPath('nope')).toBeNull();
  });
});
