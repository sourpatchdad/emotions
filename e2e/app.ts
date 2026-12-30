import { expect, test as base, type Page } from '@playwright/test';
import { EARLIER, NOW, earlier } from './diary';

export { expect };

export class App {
  constructor(readonly page: Page) {}

  /** Opens the app on the fixed day, with the made-up check-ins or with none. */
  async open({ diary = false, path = '/' } = {}) {
    await this.page.clock.setFixedTime(NOW);
    if (diary) {
      await this.page.addInitScript(
        ([key, value]) => {
          if (sessionStorage.getItem('begun')) return;
          sessionStorage.setItem('begun', '1');
          localStorage.setItem(key, value);
        },
        [EARLIER, earlier()],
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
  choose = (name: string) => this.page.getByRole('radio', { name, exact: true }).click();
  text = (text: string | RegExp) => this.page.getByText(text, { exact: typeof text === 'string' }).filter({ visible: true }).first();

  /** Taps a word on the wheel, in the middle of its label. */
  async word(name: string) {
    const find = () =>
      this.page.evaluate((word) => {
        for (const el of document.querySelectorAll('svg text')) {
          const b = el.getBoundingClientRect();
          const at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
          const seen = at.x > 0 && at.x < innerWidth && at.y > 0 && at.y < innerHeight - 50;
          if (el.textContent === word && seen) return at;
        }
        return null;
      }, name);
    await expect.poll(find, { message: `"${name}" is on the wheel` }).not.toBeNull();
    const { x, y } = (await find())!;
    await this.page.mouse.click(x, y);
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
