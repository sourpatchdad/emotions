import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import app from '../app.json';
import eas from '../eas.json';
import { scripts } from '../package.json';

const ROOT = join(__dirname, '..');
const WORKFLOWS = join(ROOT, '.github/workflows');

describe('native builds', () => {
  it('go to the same app at Expo and Apple as the first one, so an update never becomes a second app', () => {
    expect(app.expo.extra.eas.projectId).toBe('24ab781b-8da3-4f6a-a179-f37b34353d01');
    expect(app.expo.ios.bundleIdentifier).toBe('com.nbnstack.emotions');
    expect(app.expo.slug).toBe('emotions');
  });

  it('say why for everything Apple finds in the app, used or not', () => {
    // expo-file-system comes built, with code for photos in it that this app never calls. Apple turned the first upload away for it.
    expect(app.expo.ios.infoPlist.NSPhotoLibraryUsageDescription).toMatch(/does not use your photos/);
    expect(app.expo.ios.infoPlist.NSMicrophoneUsageDescription).toBeTruthy();
    expect(app.expo.ios.infoPlist.NSSpeechRecognitionUsageDescription).toBeTruthy();
    expect(app.expo.ios.infoPlist.ITSAppUsesNonExemptEncryption).toBe(false);
  });

  it('start only when a person starts them', () => {
    const run = /\beas(-cli)?\b|EXPO_TOKEN|expo\/expo-github-action|testflight|fastlane/i;
    const files = readdirSync(WORKFLOWS);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) expect(`${file} ${run.test(readFileSync(join(WORKFLOWS, file), 'utf8'))}`).toBe(`${file} false`);
    expect(Object.values(scripts).filter((s) => run.test(s))).toEqual([]);
    // Where Expo looks for workflows of its own.
    expect(existsSync(join(ROOT, '.eas'))).toBe(false);
  });

  it('keep every key and account out of the settings', () => {
    expect(JSON.stringify(eas)).not.toMatch(/key|token|password|secret|appleId|ascAppId|serviceAccount|credentialsSource|"env"/i);
  });
});
