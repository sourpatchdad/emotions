import { formatCheckInsForShare, type FormatCheckInsOptions } from '../src/features/sharing/formatCheckIns';
import { labelFor } from '../src/domain/vocabulary/lookup';
import { EMOTIONS } from '../src/domain/vocabulary/emotions';
import type { CheckIn } from '../src/storage/types';
import i18n from '../src/i18n';
import { PictureTooLongError, makeReportFile } from '../src/features/sharing/reportFile';

// The web build reads reportFile.web.ts wherever './reportFile' is imported, that file included.
jest.mock('../src/features/sharing/reportFile', () => jest.requireActual('../src/features/sharing/reportFile.web'));

const core = EMOTIONS[0];
const many = (n: number): CheckIn[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `c${i}`,
    createdAt: new Date(2026, 11, 1 + (i % 25), 8, i % 60).toISOString(),
    direction: 'inside-out',
    entries: [{ coreId: core.id, nuanceId: core.children[0].id, symptomId: core.children[0].symptoms[0].id }],
    who: 'Sam',
    what: 'Walking',
    where: 'Park',
  })) as unknown as CheckIn[];
const opts: FormatCheckInsOptions = {
  rangeLabel: 'December 2026', includeDayHeadings: true, lang: 'en', t: i18n.t, labelFor, locale: 'en-US',
};

const real = globalThis.document;
beforeEach(() => {
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      fonts: { load: async () => [] },
      createElement: () => ({ getContext: () => ({ measureText: (s: string) => ({ width: s.length * 8 }) }) }),
    },
  });
});
afterEach(() => Object.defineProperty(globalThis, 'document', { configurable: true, value: real }));

it('says a month is too long for one picture, so the sheet can offer a PDF', async () => {
  const list = many(400);
  expect(formatCheckInsForShare(list, opts)).toContain('Sam');
  await expect(makeReportFile('picture', 'month', list, opts)).rejects.toBeInstanceOf(PictureTooLongError);
});
