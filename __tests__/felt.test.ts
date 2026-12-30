import { bandsOf, feltByDay } from '../src/features/wheel/felt';
import { familyColor } from '../src/features/wheel/wheelColors';
import { made } from './helpers/screen';

const feel = (...ids: string[]) => ({ entries: ids.map((id) => ({ coreId: id.split('.')[0], nuanceId: id.includes('.') ? id : null, symptomId: null })) });
const on = (id: string, day: number, ...ids: string[]) => made(id, new Date(2026, 5, day, 9), feel(...ids));

it('counts families in the order of the wheel, whatever came most often', () => {
  const few = bandsOf([on('a', 1, 'anger.irritated', 'anger.frustrated'), on('b', 1, 'joy.grateful')]);
  const other = bandsOf([on('b', 1, 'joy.grateful'), on('a', 1, 'anger.irritated', 'anger.frustrated')]);
  expect(few).toEqual(other);
  expect(few).toHaveLength(2);
  expect(few).toContainEqual({ color: familyColor('anger'), share: 2 });
  expect(few).toContainEqual({ color: familyColor('joy'), share: 1 });
});

it('gives a day of sensations or notes alone a place and no color', () => {
  const days = feltByDay([made('a', new Date(2026, 5, 2, 9), { entries: [{ coreId: null, nuanceId: null, symptomId: 'body.tight-chest' }] }), made('b', new Date(2026, 5, 2, 11), { entries: [], what: 'A note.' })]);
  expect([...days]).toEqual([['2026-06-02', { count: 2, bands: [] }]]);
});
