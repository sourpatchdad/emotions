// The eight pictures of the store page: what each says, when it is, and how to come to that screen. The check-ins are made up.
import { EARLIER } from '../../../e2e/diary.ts';

export const LANGUAGES = { 'en-US': 'en', 'es-MX': 'es' };
/** Each device as the app sees it, and the picture Apple takes. */
export const SCREENS = {
  iphone: { width: 440, height: 956, scale: 3, top: 62, bottom: 34, canvas: [1320, 2868] },
  ipad: { width: 1376, height: 1032, scale: 2, top: 24, bottom: 20, canvas: [2752, 2064] },
};
const TODAY = [2026, 9, 22];
export const at = (hour, minute) => new Date(...TODAY, hour, minute);

// No real person wrote any of these. [days ago, hour, minute, feelings, sensations, [who, where, note] in English and in Spanish]
const DAYS = [
  [0, 8, 20, ['joy.hopeful'], ['body.warm-chest'], ['', 'Home', 'Coffee on the porch before anyone was up.'], ['', 'Casa', 'Café en el patio antes de que despertaran todos.']],
  [1, 19, 20, ['connection.loved', 'joy.playful'], ['body.warm-chest'], ['Lee, Ana', 'The park', 'Everybody came. Somebody brought a kite.'], ['Luis, Ana', 'El parque', 'Vinieron todos. Alguien trajo un papalote.']],
  [2, 13, 5, ['fear.anxious'], ['body.tight-chest', 'body.shallow-breathing'], ['Sam', 'Work', 'Big presentation tomorrow.'], ['Sam', 'El trabajo', 'Mañana es la presentación.']],
  [3, 21, 40, ['calm.content'], ['body.slow-breathing'], ['', 'Home', 'Rain on the skylight and a long book.'], ['', 'Casa', 'Lluvia en la ventana y un libro largo.']],
  [4, 20, 10, ['sadness.lonely'], ['body.heavy-chest'], ['', 'Home', 'Quiet house tonight.'], ['', 'Casa', 'La casa está callada esta noche.']],
  [6, 18, 30, ['joy.grateful'], ['body.warm-chest'], ['Mom', 'The garden', 'She showed me how to tie up the tomatoes, the way her mother did. We stayed out until the light was gone and hardly talked. I want to remember that.'], ['Mamá', 'El jardín', 'Me enseñó a amarrar los tomates como lo hacía su mamá. Nos quedamos afuera hasta que se fue la luz, casi sin hablar. Quiero acordarme de eso.']],
  [7, 16, 0, ['surprise.amazed'], [], ['Ana', 'The lake', 'Two herons, right by the dock.'], ['Ana', 'El lago', 'Dos garzas, junto al muelle.']],
  [9, 18, 15, ['anger.frustrated'], ['body.tight-jaw'], ['Sam', 'Work', 'The meeting ran long and nobody said why.'], ['Sam', 'El trabajo', 'La junta se alargó y nadie dijo por qué.']],
  [10, 8, 10, ['calm.present'], ['body.slow-breathing'], ['', 'The train', ''], ['', 'El tren', '']],
  [12, 12, 0, ['joy.grateful', 'connection.supported'], ['body.relaxed-muscles'], ['Lee', 'Home', 'Lee fixed the gate and stayed for lunch.'], ['Luis', 'Casa', 'Luis arregló la puerta y se quedó a comer.']],
  [14, 22, 0, ['shame.embarrassed'], ['body.tight-stomach'], ['', 'Work', ''], ['', 'El trabajo', '']],
  [15, 17, 30, ['joy.grateful'], ['body.warm-chest'], ['Mom', 'The garden', 'First tomatoes.'], ['Mamá', 'El jardín', 'Los primeros tomates.']],
  [17, 19, 0, ['fear.anxious', 'joy.excited'], ['body.racing-heart'], ['Ana', 'The train', ''], ['Ana', 'El tren', '']],
  [19, 7, 45, ['calm.relieved'], [], ['', 'Home', ''], ['', 'Casa', '']],
  [21, 20, 0, ['joy.grateful'], ['body.warm-chest'], ['Mom', 'Home', 'Soup, finally the way she makes it.'], ['Mamá', 'Casa', 'La sopa, por fin como la hace ella.']],
];

/** The same check-ins where the app looks for those of an early version, so opening it brings them in. */
export function diary(lang, now) {
  const checkIns = [];
  const entries = [];
  DAYS.forEach(([days, hour, minute, feelings, sensations, en, es], i) => {
    const time = new Date(TODAY[0], TODAY[1], TODAY[2] - days, hour, minute);
    if (time > now) return;
    const [who, place, what] = lang === 'es' ? es : en;
    checkIns.push({ id: `c${i}`, created_at: time.toISOString(), direction: 'inside-out', who: who || null, what: what || null, place: place || null });
    [...feelings.map((id) => [id.split('.')[0], id, null]), ...sensations.map((id) => [null, null, id])].forEach(([core_id, nuance_id, symptom_id], position) =>
      entries.push({ id: `c${i}-${position}`, check_in_id: `c${i}`, position, core_id, nuance_id, symptom_id }),
    );
  });
  return [EARLIER, JSON.stringify({ checkIns, entries })];
}

const note = { en: /She showed me how/, es: /Me enseñó a amarrar/ };
const journal = ({ tab, t }) => tab(t.tabs.journal);

/**
 * `hour` colors the land behind the picture. `go` is given what shoot.mjs makes for each page. An iPad is shown large and in part: `pad` is
 * the point of its screen, from the left, that stands in the middle, and how wide it is beside the picture.
 */
export const SCENES = [
  { file: '1-find-the-words', hour: 'sunrise', pad: [785, 1], time: at(7, 10), says: { en: 'Find the words for how you feel', es: 'Encuentra palabras para lo que sientes' }, go: async () => undefined },
  {
    file: '2-the-art-of-feeling',
    hour: 'sunrise',
    pad: [785, 1],
    time: at(8, 20),
    says: { en: 'The art of feeling', es: 'El arte de sentir' },
    go: async ({ word }) => word('joy'),
  },
  {
    file: '3-listen-to-your-body',
    hour: 'sun',
    pad: [785, 1],
    time: at(13, 5),
    says: { en: 'Listen to your body', es: 'Escucha a tu cuerpo' },
    go: async ({ word }) => {
      await word('excited');
      await word('heart');
    },
  },
  { file: '4-every-moment', hour: 'sun', pad: [605, 1], time: at(14, 30), says: { en: 'Every moment tells a story', es: 'Cada momento cuenta una historia' }, go: journal },
  {
    file: '5-patterns-in-color',
    hour: 'dusk',
    pad: [785, 1],
    time: at(18, 40),
    says: { en: 'See your patterns in color', es: 'Mira tus patrones en color' },
    go: async (app) => {
      await app.tab(app.t.tabs.patterns);
    },
  },
  {
    file: '6-a-space-for-your-thoughts',
    hour: 'dusk',
    pad: [838, 1.15],
    time: at(19, 10),
    says: { en: 'A space for your thoughts', es: 'Un espacio para lo que piensas' },
    go: async (app) => {
      await journal(app);
      await app.press(note[app.lang]);
    },
  },
  {
    file: '7-share-what-you-choose',
    hour: 'moon',
    pad: [688, 0.94],
    time: at(21, 30),
    dark: true,
    says: { en: 'Share only what you choose', es: 'Comparte solo lo que elijas' },
    go: async (app) => {
      await journal(app);
      await app.press(note[app.lang]);
      await app.press(/^(Share this check-in|Compartir este registro)$/);
      // A phone has no PDF to offer.
      await app.page.getByText('PDF', { exact: true }).filter({ visible: true }).first().evaluate((el) => (el.closest('[role]') ?? el.parentElement).remove());
    },
  },
  {
    file: '8-your-feelings-stay-yours',
    hour: 'moon',
    pad: [688, 1.2],
    time: at(22, 10),
    dark: true,
    says: { en: 'Your feelings stay yours', es: 'Lo que sientes es tuyo' },
    go: async (app) => {
      await journal(app);
      await app.press(app.t.settings.label);
      // It ends before the words for an emergency, which are no part of a picture that sells something.
      await app.until(app.t.settings.helpNow, app.device === 'ipad' ? 735 : undefined);
    },
  },
];
