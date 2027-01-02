import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// The cover is Swift, so a phone has to show that it works. Here only the names it depends on are held together: a wrong one
// would leave it out of a build, or leave it blank, without an error.
const at = (...parts: string[]) => join(__dirname, '..', ...parts);
const COVER = at('modules', 'privacy-cover');
const read = (...parts: string[]) => readFileSync(join(COVER, ...parts), 'utf8');
const plugin = (file: string) => readFileSync(at('node_modules', 'expo-splash-screen', 'plugin', 'build', file), 'utf8');

describe('the cover in the list of open apps', () => {
  it('is linked into an iPhone build under the name of a class that is there', () => {
    const config = JSON.parse(read('expo-module.config.json')) as { platforms: string[]; apple: { modules: string[] } };
    expect(config.platforms).toEqual(['apple']);
    const swift = readdirSync(join(COVER, 'ios')).filter((f) => f.endsWith('.swift')).map((f) => read('ios', f)).join('\n');
    for (const name of config.apple.modules) expect(swift).toContain(`public class ${name}: Module`);
  });

  it('shows the screen the app opens with', () => {
    const swift = read('ios', 'AppCover.swift');
    expect(swift).toContain('UIStoryboard(name: "SplashScreen"');
    expect(plugin('withIosSplashScreenStoryboard.js')).toContain("STORYBOARD_FILE_PATH = './SplashScreen.storyboard'");
    expect(swift).toContain('UIColor(named: "SplashScreenBackground")');
    expect(plugin('withIosSplashColors.js')).toContain('SplashScreenBackground.colorset');
  });

  it('comes as soon as the app is not the one in use, and is whole before iOS takes its picture', () => {
    const swift = read('ios', 'AppCover.swift');
    for (const [when, what] of [['willDeactivate', 'pause'], ['didEnterBackground', 'leave'], ['didActivate', 'comeBack']]) {
      expect(swift).toContain(`selector: #selector(${what}(_:)), name: UIScene.${when}Notification`);
    }
    const leave = swift.slice(swift.indexOf('func leave('), swift.indexOf('func cover('));
    expect(leave).toContain('removeAllAnimations()');
    expect(leave).toContain('cover.alpha = 1');
    expect(leave).not.toContain('animate(');
  });
});
