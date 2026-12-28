// Language preference: saved on the phone, loaded before first render, and
// "follow the phone" resolves through the device locale.

const mockStore = new Map<string, string>();
let mockDeviceCode = 'en';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockStore.get(key) ?? null,
    setItemSync: (key: string, value: string) => {
      mockStore.set(key, value);
    },
  },
}));

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: mockDeviceCode }],
}));

function loadI18n() {
  let mod!: typeof import('../src/i18n');
  jest.isolateModules(() => {
    mod = require('../src/i18n');
  });
  return mod;
}

beforeEach(() => {
  mockStore.clear();
  mockDeviceCode = 'en';
});

describe('language preference', () => {
  it('follows the phone when nothing is saved', () => {
    mockDeviceCode = 'es';
    const { default: i18n, getLanguageChoice } = loadI18n();
    expect(getLanguageChoice()).toBe('device');
    expect(i18n.language).toBe('es');
  });

  it('falls back to English for a phone language the app does not carry', () => {
    mockDeviceCode = 'fr';
    const { default: i18n } = loadI18n();
    expect(i18n.language).toBe('en');
  });

  it('starts in the saved language even when the phone uses another', () => {
    mockStore.set('settings.language', 'es');
    mockDeviceCode = 'en';
    const { default: i18n, getLanguageChoice } = loadI18n();
    expect(getLanguageChoice()).toBe('es');
    expect(i18n.language).toBe('es');
  });

  it('ignores a saved value it does not recognize', () => {
    mockStore.set('settings.language', 'klingon');
    const { getLanguageChoice } = loadI18n();
    expect(getLanguageChoice()).toBe('device');
  });

  it('persists a new choice, switches the language and notifies listeners', async () => {
    const { default: i18n, setLanguageChoice, subscribeLanguageChoice, getLanguageChoice } = loadI18n();
    const listener = jest.fn();
    const unsubscribe = subscribeLanguageChoice(listener);
    await setLanguageChoice('es');
    expect(mockStore.get('settings.language')).toBe('es');
    expect(getLanguageChoice()).toBe('es');
    expect(i18n.language).toBe('es');
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();

    await setLanguageChoice('device');
    expect(mockStore.get('settings.language')).toBe('device');
    expect(i18n.language).toBe('en');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('survives a store that cannot be read', () => {
    jest.isolateModules(() => {
      jest.doMock('expo-sqlite/kv-store', () => ({
        __esModule: true,
        default: {
          getItemSync: () => {
            throw new Error('disk');
          },
          setItemSync: () => {
            throw new Error('disk');
          },
        },
      }));
      mockDeviceCode = 'es';
      const lang = require('../src/settings/language') as typeof import('../src/settings/language');
      expect(lang.readLanguageChoice()).toBe('device');
      expect(lang.saveLanguageChoice('en')).toBe(false);
      expect(lang.resolveLanguage('device')).toBe('es');
      jest.dontMock('expo-sqlite/kv-store');
    });
  });
});
