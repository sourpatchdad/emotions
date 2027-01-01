// Speech on a phone, against a stand-in for the native module.
import { Platform } from 'react-native';

const listeners: Record<string, (e: unknown) => void> = {};
const mockSpeech = {
  supportsOnDeviceRecognition: jest.fn(() => true),
  getSupportedLocales: jest.fn(async () => ({ locales: [], installedLocales: ['en-AU', 'en-US', 'es-MX'] })),
  requestMicrophonePermissionsAsync: jest.fn(async () => ({ granted: true })),
  addListener: jest.fn((name: string, fn: (e: unknown) => void) => {
    listeners[name] = fn;
    return { remove: () => delete listeners[name] };
  }),
  start: jest.fn((_options: Record<string, unknown>) => undefined),
  stop: jest.fn(),
  setAudioSessionActiveIOS: jest.fn(),
};
jest.mock('expo', () => ({ requireOptionalNativeModule: () => mockSpeech }));

// Loaded after the stand-in above exists.
const { dictationWay, startDictation } = require('../src/speech/dictation') as typeof import('../src/speech/dictation');

const settle = () => new Promise<void>((r) => setImmediate(() => r()));
const heard = (transcript: string, isFinal = false) => listeners.result({ isFinal, results: [{ transcript }] });

beforeEach(() => jest.clearAllMocks());

it('listens only on the device, in the nearest language the phone has', async () => {
  expect(await dictationWay('en-CA')).toBe('device');
  startDictation('en-CA', { onText: jest.fn(), onEnd: jest.fn() });
  await settle();
  expect(mockSpeech.start).toHaveBeenCalledWith(expect.objectContaining({ lang: 'en-US', requiresOnDeviceRecognition: true }));
  expect(mockSpeech.start.mock.calls[0][0]).not.toHaveProperty('recordingOptions');
});

it('leaves it to the keyboard where the phone cannot do it by itself', async () => {
  mockSpeech.supportsOnDeviceRecognition.mockReturnValueOnce(false);
  expect(await dictationWay('en-US')).toBe('keyboard');
  expect(await dictationWay('fr-FR')).toBe('keyboard');
  const os = jest.replaceProperty(Platform, 'OS', 'android');
  const version = jest.spyOn(Platform, 'Version', 'get').mockReturnValue(32 as never);
  expect(await dictationWay('en-US')).toBe('keyboard');
  os.restore();
  version.mockRestore();
});

it('keeps what came before a pause', async () => {
  const onText = jest.fn();
  const onEnd = jest.fn();
  const session = startDictation('es-US', { onText, onEnd });
  await settle();
  heard('un día');
  heard('un día largo.', true);
  heard(' y luego');
  expect(onText).toHaveBeenLastCalledWith('un día largo. y luego');
  session.stop();
  expect(mockSpeech.stop).toHaveBeenCalled();
  listeners.end(null);
  expect(onEnd).toHaveBeenCalledWith('done');
  expect(listeners).toEqual({});
});

it('says so when the microphone is refused, and never starts once it was stopped', async () => {
  const onEnd = jest.fn();
  mockSpeech.requestMicrophonePermissionsAsync.mockResolvedValueOnce({ granted: false });
  startDictation('en-US', { onText: jest.fn(), onEnd });
  await settle();
  expect(onEnd).toHaveBeenCalledWith('denied');
  startDictation('en-US', { onText: jest.fn(), onEnd: jest.fn() }).stop();
  await settle();
  expect(mockSpeech.start).not.toHaveBeenCalled();
});

const startAndHear = async (error: string) => {
  const onEnd = jest.fn();
  startDictation('es-US', { onText: jest.fn(), onEnd });
  await settle();
  listeners.error({ error });
  listeners.end?.(null);
  return onEnd.mock.calls.flat();
};

it('tells apart an iPhone that cannot hear this language from one that failed', async () => {
  expect(await startAndHear('not-allowed')).toEqual(['cannot']);
  expect(await startAndHear('service-not-allowed')).toEqual(['cannot']);
  expect(await startAndHear('audio-capture')).toEqual(['failed']);
});

it('takes a call as the end and not as a failure, and lets music go on', async () => {
  expect(await startAndHear('interrupted')).toEqual(['done']);
  expect(mockSpeech.setAudioSessionActiveIOS).toHaveBeenCalledWith(false, { notifyOthersOnDeactivation: true });
});

describe('the language being spoken', () => {
  const startedWith = async (os: 'ios' | 'android', version: number, locale: string) => {
    const platform = jest.replaceProperty(Platform, 'OS', os);
    const spy = jest.spyOn(Platform, 'Version', 'get').mockReturnValue(version as never);
    try {
      await dictationWay(locale);
      startDictation(locale, { onText: jest.fn(), onEnd: jest.fn() });
      await settle();
      return mockSpeech.start.mock.lastCall![0];
    } finally {
      platform.restore();
      spy.mockRestore();
    }
  };

  it('is followed on Android 14, between the two the app speaks', async () => {
    expect(await startedWith('android', 34, 'es-US')).toMatchObject({
      lang: 'es-MX',
      requiresOnDeviceRecognition: true,
      androidIntentOptions: {
        EXTRA_ENABLE_LANGUAGE_SWITCH: 'quick_response',
        EXTRA_LANGUAGE_SWITCH_ALLOWED_LANGUAGES: ['es-MX', 'en-US'],
      },
    });
  });

  it('stays the app language where the phone cannot switch or has only one', async () => {
    expect(await startedWith('android', 33, 'en-US')).not.toHaveProperty('androidIntentOptions');
    expect(await startedWith('ios', 26, 'en-US')).not.toHaveProperty('androidIntentOptions');
    mockSpeech.getSupportedLocales.mockResolvedValueOnce({ locales: [], installedLocales: ['en-US'] });
    expect(await startedWith('android', 34, 'en-US')).not.toHaveProperty('androidIntentOptions');
  });

  it('is looked up before the tap, not after it', async () => {
    await dictationWay('en-US');
    mockSpeech.getSupportedLocales.mockClear();
    startDictation('en-US', { onText: jest.fn(), onEnd: jest.fn() });
    await settle();
    expect(mockSpeech.start).toHaveBeenCalled();
    expect(mockSpeech.getSupportedLocales).not.toHaveBeenCalled();
  });
});
