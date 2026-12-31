import React from 'react';
import { TextInput } from 'react-native';
import { act } from 'react-test-renderer';
import { FAMILIES } from '../src/domain/vocabulary';
import { WordFinder } from '../src/features/checkin/WordFinder';
import i18n from '../src/i18n';
import { show } from './helpers/screen';

jest.mock('../src/settings/store', () => ({ readSetting: () => null, writeSetting: jest.fn() }));
const { writeSetting } = jest.requireMock<{ writeSetting: jest.Mock }>('../src/settings/store');

const chosen = jest.fn();
const open = async (lang: string) => {
  await i18n.changeLanguage(lang);
  const page = await show(<WordFinder visible feelings={[]} sensations={[]} onFeeling={chosen} onSensation={jest.fn()} footer={null} onClose={jest.fn()} />);
  return { ...page, type: (text: string) => act(async () => page.root.findByType(TextInput).props.onChangeText(text)) };
};
const help = () => i18n.t('common.urgentHelp');

describe.each([['en', 'I want to die', 'lonely'], ['es', 'no quiero vivir', 'triste']] as const)('the safety message in %s', (lang, urgent, everyday) => {
  it('shows beside every word instead of in their place, and goes when the text does', async () => {
    const page = await open(lang);
    expect(page.texts()).not.toContain(help());
    await page.type(urgent);
    expect(page.texts()).toContain(help());
    // A number that can be called is part of it, in the words and on a button.
    expect(page.texts()).toContain(i18n.t('common.crisisLine'));
    expect(page.has(i18n.t('common.crisisCall'))).toBe(true);
    for (const f of FAMILIES) expect(page.texts()).toContain(f.meaning[lang]);
    await page.type(everyday);
    expect(page.texts()).not.toContain(help());
    await page.close();
  });

  it('chooses, keeps and sends nothing', async () => {
    const fetched = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('no network in tests'));
    const logged = jest.spyOn(console, 'log');
    writeSetting.mockClear();
    chosen.mockClear();
    const page = await open(lang);
    await page.type(urgent);
    await page.close();
    for (const spy of [fetched, logged, writeSetting, chosen]) expect(spy).not.toHaveBeenCalled();
    expect(page.store.all.size).toBe(0);
    fetched.mockRestore();
    logged.mockRestore();
  });
});
