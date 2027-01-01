import { execFileSync } from 'node:child_process';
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

  it('say it in Spanish too', () => {
    const spanish = app.expo.locales.es.ios;
    expect(Object.keys(spanish).sort()).toEqual(Object.keys(app.expo.ios.infoPlist).filter((key) => key.endsWith('UsageDescription')).sort());
    for (const text of Object.values(spanish)) expect(text).not.toMatch(/[\u2013\u2014!]|Your|photos/);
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
    expect(JSON.stringify(eas)).not.toMatch(/key|token|password|secret|appleId|serviceAccount|credentialsSource|"env"/i);
    // Two public numbers, and nothing else. Without them Expo looks for the app at Apple, which once answered 403.
    expect(eas.submit).toEqual({ production: { ios: { appleTeamId: 'KV634PS378', ascAppId: '6854237732' } } });
  });

  it('leave the build number to Expo, which raises it for each production build', () => {
    expect(eas.cli.appVersionSource).toBe('remote');
    expect(eas.build.production.autoIncrement).toBe(true);
    expect(app.expo.ios).not.toHaveProperty('buildNumber');
  });

  it('make one Android app, which takes out what packages ask for and it never uses', () => {
    expect(app.expo.android.package).toBe(app.expo.ios.bundleIdentifier);
    expect(app.expo.android.permissions).toEqual(['android.permission.RECORD_AUDIO']);
    expect(app.expo.android.blockedPermissions).toEqual(expect.arrayContaining(['READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'SYSTEM_ALERT_WINDOW'].map((name) => `android.permission.${name}`)));
    // What expo-notifications brings along for push messages, for where an install came from and for a number on the icon.
    expect(app.expo.android.blockedPermissions).toEqual(expect.arrayContaining(['com.google.android.c2dm.permission.RECEIVE', 'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE', 'com.sec.android.provider.badge.permission.WRITE']));
  });

  it('upload everything the app is made of, and nothing private', () => {
    // Expo reads .easignore in place of .gitignore, so it has to hold every rule of it.
    const rules = (file: string) => readFileSync(join(ROOT, file), 'utf8').split(/\r?\n/).filter((line) => line && !/^[#!]/.test(line));
    const left = rules('.easignore');
    expect(rules('.gitignore').filter((rule) => !left.includes(rule))).toEqual([]);
    expect(left).toEqual(expect.arrayContaining(['.git', '.impeccable', '.agents-handoff.md', '.eng-review', '.design-review', '.dev-runs', '.env*', '*.env']));

    const git = (...args: string[]) => execFileSync('git', ['ls-files', ...args], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n');
    const out = new Set(git('--cached', '--ignored', '--exclude-from=.easignore'));
    const sent = git().filter((file) => !out.has(file));
    expect(git('src', 'assets', 'public').filter((file) => out.has(file))).toEqual([]);
    expect(sent).toEqual(expect.arrayContaining(['app.json', 'eas.json', 'package.json', 'package-lock.json', 'babel.config.js', 'metro.config.js', 'tsconfig.json', 'index.ts']));
    expect(sent.filter((file) => /^(docs|e2e|__tests__|scripts)\//.test(file))).toEqual([]);
  });
});
