import { expect, test as base, type Page } from '@playwright/test';
import { DIARY, EARLIER, NOW, earlier, type Row } from './diary';

export { expect };

export class App {
  constructor(readonly page: Page) {}

  /** Opens the app on the fixed day, with the made-up check-ins, with others or with none. */
  async open({ diary = false, path = '/' }: { diary?: boolean | Row[]; path?: string } = {}) {
    await this.page.clock.setFixedTime(NOW);
    if (diary) {
      await this.page.addInitScript(
        ([key, value]) => {
          if (sessionStorage.getItem('begun')) return;
          sessionStorage.setItem('begun', '1');
          localStorage.setItem(key, value);
        },
        [EARLIER, earlier(diary === true ? DIARY : diary)],
      );
    }
    await this.page.goto(path);
    await expect(this.tab('Check in').or(this.tab('Registrar'))).toBeVisible();
    await this.page.evaluate(() => document.fonts.ready);
  }

  tab = (name: string) => this.page.getByRole('tab', { name });
  go = (name: string) => this.tab(name).click();
  button = (name: string | RegExp) => this.page.getByRole('button', { name, exact: true }).filter({ visible: true }).first();
  press = (name: string | RegExp) => this.button(name).click();
  /** Opens a check-in in the journal, which shows it to read, and goes on to change it. */
  edit = async (name: RegExp) => {
    await this.press(name);
    await this.press('Edit');
  };
  choose = (name: string) => this.page.getByRole('radio', { name, exact: true }).click();
  text = (text: string | RegExp) => this.page.getByText(text, { exact: typeof text === 'string' }).filter({ visible: true }).first();

  /**
   * Reloads once the pages that were open are out of the browser's history. Closing one goes back a step,
   * and a reload during that step is called off by the browser, as it would be for a person too fast to be one.
   */
  async reload(layers = 0) {
    await this.page.waitForFunction((open) => (history.state?.feelingsDepth ?? 0) === open, layers);
    await this.page.reload();
  }

  /** Where a word on the wheel is, in the middle of its label, once the wheel has brought it to rest. A tap aimed earlier lands on its neighbor. */
  private async spot(name: string) {
    const find = () =>
      this.page.evaluate((word) => {
        for (const el of document.querySelectorAll('svg text')) {
          const b = el.getBoundingClientRect();
          const at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
          const seen = at.x > 0 && at.x < innerWidth && at.y > 0 && at.y < innerHeight - 50;
          // A long name stands on two lines, each its own text.
          if (seen && (el.textContent === word || word.startsWith(`${el.textContent} `))) return at;
        }
        return null;
      }, name);
    await expect.poll(find, { message: `"${name}" is on the wheel` }).not.toBeNull();
    let at = await find();
    await expect
      .poll(async () => {
        const before = at;
        await this.page.waitForTimeout(50);
        at = await find();
        return at && before ? Math.hypot(at.x - before.x, at.y - before.y) : Infinity;
      }, { message: `"${name}" comes to rest`, intervals: [0] })
      .toBeLessThan(0.5);
    return at!;
  }

  /** Taps a word on the wheel. */
  async word(name: string) {
    const { x, y } = await this.spot(name);
    await this.page.mouse.click(x, y);
  }

  /** Holds a finger still on a word until the screen says what it means. */
  async hold(name: string) {
    const { x, y } = await this.spot(name);
    await this.page.mouse.move(x, y);
    await this.page.mouse.down();
    await this.page.waitForTimeout(650);
    await this.page.mouse.up();
  }
}

/** Fails a test when the page logs an error or asks another server for anything. */
export const test = base.extend<{ app: App }>({
  app: async ({ page, baseURL }, run) => {
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
    page.on('request', (r) => {
      if (!/^(data|blob):/.test(r.url()) && !r.url().startsWith(baseURL!)) problems.push(`asked ${r.url()}`);
    });
    await run(new App(page));
    expect(problems).toEqual([]);
  },
});
