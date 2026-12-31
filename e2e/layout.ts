import type { Page } from '@playwright/test';
import type { App } from './app';

/** What is said on the check-in screen in each language, for the walk below. */
export const SAID = {
  en: { locale: 'en-US', tab: 'Check in', unsure: "I'm not sure", joy: 'Joy', keep: 'Just Joy', grateful: 'Grateful', relieved: 'Relieved', excited: 'Excited', playful: 'Playful', loved: 'Loved', heart: 'Racing heart', save: 'Save check-in', note: 'Add a note', edit: 'Edit note', journal: 'See in Journal', saved: 'Saved in this browser.', failed: /^Couldn't save/, full: /^A check-in holds up to 5 feelings/, remove: 'Remove', choose: 'Choose this', add: 'Add this', what: 'What happened?', back: 'Back' },
  es: { locale: 'es-US', tab: 'Registrar', unsure: 'No lo tengo claro', joy: 'Alegría', keep: 'Solo Alegría', grateful: 'Gratitud', relieved: 'Alivio', excited: 'Entusiasmo', playful: 'Diversión', loved: 'Cariño', heart: 'Corazón acelerado', save: 'Guardar registro', note: 'Agregar una nota', edit: 'Editar la nota', journal: 'Ver en el diario', saved: 'Guardado en este navegador.', failed: /^No se pudo guardar/, full: /^Un registro tiene hasta 5/, remove: 'Quitar', choose: 'Elegir esta', add: 'Agregar esta', what: '¿Qué pasó?', back: 'Atrás' },
} as const;
export type Lang = keyof typeof SAID;

export type Seen = {
  /** What is wrong with the page, in words. Empty when everything can be seen and reached. */
  wrong: string[];
  /** Where the rim of the wheel is, which no pick may move. */
  rim: number;
  /** The paper left between the words and what is under them. */
  left: number;
};

/**
 * Reads the check-in screen as it is drawn: what scrolls, what is cut off, what lies over what, and
 * whether each button can really be pressed where it is.
 */
export async function look(page: Page, buttons: readonly string[]): Promise<Seen> {
  return page.evaluate((names) => {
    const wrong: string[] = [];
    const words = document.querySelector<HTMLElement>('[data-testid="over-the-wheel"]')!;
    const wheel = document.querySelector<HTMLElement>('[role="slider"], [role="adjustable"]')!;
    const rim = wheel.getBoundingClientRect();
    const beside = rim.left > innerWidth * 0.3;
    const tabs = document.querySelector('[role="tablist"]')!.getBoundingClientRect();
    const floor = tabs.width > tabs.height ? tabs.top : innerHeight;
    const said = (el: Element) => (el.getAttribute('aria-label') ?? el.textContent ?? '').slice(0, 40);

    // Nothing on the screen scrolls: not the page, and nothing inside it.
    for (let at: Element | null = words; at; at = at.parentElement) {
      if (at.scrollHeight > at.clientHeight + 1 && getComputedStyle(at).overflowY !== 'visible') wrong.push(`${at.tagName} scrolls by ${at.scrollHeight - at.clientHeight}`);
    }
    for (const el of words.querySelectorAll('*')) {
      if (/auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) wrong.push(`a part of the words scrolls by ${el.scrollHeight - el.clientHeight}`);
    }

    // Every line and button is inside the window, whole, and clear of the times of day and the wheel.
    const times = [...document.querySelectorAll('[role="button"]')].filter((b) => b.querySelector('svg') && !words.contains(b) && b.getBoundingClientRect().bottom > words.getBoundingClientRect().bottom && b.getBoundingClientRect().top < rim.top + 40 && !b.closest('[role="tablist"]') && getComputedStyle(b).visibility !== 'hidden');
    const shapes = times.flatMap((b) => [...b.children].map((c) => ({ said: said(b), box: c.getBoundingClientRect() })));
    const lines = [...words.querySelectorAll('*')].filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) || el.getAttribute('role') === 'button');
    let lowest = 0;
    for (const el of lines) {
      const b = el.getBoundingClientRect();
      lowest = Math.max(lowest, b.bottom);
      if (b.top < -0.5 || b.left < -0.5 || b.right > innerWidth + 0.5 || b.bottom > floor + 0.5) wrong.push(`"${said(el)}" is outside the window`);
      if (!beside && b.bottom > rim.top + 0.5) wrong.push(`"${said(el)}" is ${Math.round(b.bottom - rim.top)} under the rim`);
      // A long list of what was just saved may end in dots. The journal has all of it.
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === 'hidden' && !el.textContent!.includes(', ')) wrong.push(`"${said(el)}" is cut short`);
      for (const s of shapes) {
        if (b.left < s.box.right && b.right > s.box.left && b.top < s.box.bottom && b.bottom > s.box.top) wrong.push(`"${said(el)}" lies over ${s.said}`);
      }
    }

    // Each button is there, on the top, and tall enough for a finger.
    for (const name of names) {
      const it = [...words.querySelectorAll('[role="button"]')].find((b) => said(b) === name);
      if (!it) {
        wrong.push(`"${name}" is not there`);
        continue;
      }
      const { left, right, top, bottom } = it.getBoundingClientRect();
      const middle = (left + right) / 2;
      const spots = [[left + 12, top + 6], [right - 12, bottom - 6], [middle, top + 1], [middle, bottom - 1], [middle, (top + bottom) / 2], [middle, (top + bottom) / 2 - 21], [middle, (top + bottom) / 2 + 21]];
      if (!spots.every(([x, y]) => it.contains(document.elementFromPoint(x, y)))) wrong.push(`"${name}" is covered, or under 44 points tall`);
    }
    return { wrong: [...new Set(wrong)], rim: Math.round(rim.top), left: Math.round((beside ? floor : rim.top) - lowest) };
  }, buttons);
}

/** Changes the window's size, and waits until the screen has been set for it. */
export async function resize(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    const tall = () => document.querySelector('[data-testid="over-the-wheel"]')!.parentElement!.parentElement!.style.minHeight;
    const tabs = document.querySelector('[role="tablist"]')!;
    for (let i = 0; i < 120; i++) {
      const bar = tabs.getBoundingClientRect();
      if (Math.abs(parseFloat(tall()) - (bar.width > bar.height ? bar.top : innerHeight)) < 1.5) break;
      await frame();
    }
    await frame();
    await frame();
  });
}

/** Everything the check-in screen can show, one after another, as a person would come to it. */
export async function* walk(app: App, lang: Lang): AsyncGenerator<{ name: string; buttons: string[] }> {
  const said = SAID[lang];
  const { page } = app;
  const wheel = page.locator('[role="slider"], [role="adjustable"]').first();
  /** One tap at a time, as a finger would. */
  const tap = async (...names: string[]) => {
    for (const name of names) {
      await app.word(name);
      await page.waitForTimeout(120);
    }
  };
  /** Puts the keyboard on a ring: the families, the feelings or the body. */
  const ring = async (out: 0 | 1 | 2) => {
    await wheel.focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
    for (let i = 0; i < out; i++) await page.keyboard.press('ArrowUp');
  };
  /** Moves along a ring and picks each word it comes to. */
  const pickAlong = async (n: number) => {
    for (let i = 0; i < n; i++) {
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
    }
  };

  yield { name: 'rest', buttons: [said.unsure] };

  await ring(1);
  yield { name: 'reading a word', buttons: [said.choose, said.unsure] };

  await app.hold(said.grateful);
  yield { name: 'holding a word', buttons: [said.choose, said.unsure] };

  await tap(said.joy);
  yield { name: 'a family', buttons: [said.keep] };
  await app.hold(said.excited);
  yield { name: 'holding a word in a family', buttons: [] };

  await tap(said.grateful);
  yield { name: 'one feeling', buttons: [said.save, said.note] };

  await ring(2);
  yield { name: 'reading a word with one picked', buttons: [said.add, said.save] };

  await app.hold(said.excited);
  yield { name: 'holding a word with one picked', buttons: [said.add, said.save] };

  await tap(said.heart);
  yield { name: 'a feeling and a sensation', buttons: [said.save, said.note] };

  // Saving here would keep the broad word too, so it waits until the family is closed.
  await tap(said.joy);
  yield { name: 'a family with some picked', buttons: [] };
  await page.getByRole('button', { name: said.back, exact: true }).click();

  await app.press(`${said.remove} ${said.grateful}`);
  yield { name: 'one sensation', buttons: [said.save, said.note] };

  await tap(said.relieved, said.grateful, said.excited);
  yield { name: 'three feelings and a sensation', buttons: [said.save, said.note] };

  await tap(said.playful, said.loved);
  yield { name: 'five feelings and a sensation', buttons: [said.save, said.note] };

  // One more than a check-in holds.
  await ring(1);
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
  await pickAlong(1);
  yield { name: 'one feeling too many', buttons: [said.save, said.note] };

  await ring(2);
  await pickAlong(5);
  yield { name: 'five feelings and six sensations', buttons: [said.save, said.note] };

  await app.press(said.note);
  await page.getByPlaceholder(/./).first().fill('Something made up for a test.');
  await page.keyboard.press('Escape');
  yield { name: 'all of it and a note', buttons: [said.save, said.edit] };

  // The browser refuses to write.
  await page.evaluate(() => {
    const at = IDBObjectStore.prototype as unknown as Record<string, unknown>;
    (window as unknown as { kept: unknown[] }).kept = [at.add, at.put];
    at.add = at.put = () => {
      throw new DOMException('no room', 'QuotaExceededError');
    };
  });
  await app.press(said.save);
  await app.text(said.failed).waitFor();
  yield { name: 'a save that failed', buttons: [said.save, said.edit] };
  await page.evaluate(() => {
    const at = IDBObjectStore.prototype as unknown as Record<string, unknown>;
    [at.add, at.put] = (window as unknown as { kept: unknown[] }).kept;
  });

  await app.press(said.save);
  await app.text(said.saved).waitFor();
  yield { name: 'saved', buttons: [said.edit, said.journal] };
}
