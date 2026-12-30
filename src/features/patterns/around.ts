import { plain } from '../../domain/vocabulary';
import type { PictureName } from '../../ui/art/Picture';

// What people write for a place or for who was there, in English and in Spanish, and the picture that fits it.
// The first match wins. The words under the picture are always the person's own.
const PLACES: [PictureName, RegExp][] = [
  ['kitchen', /kitchen|cocina/],
  ['bed', /\bbed|\bcama\b|dormitorio/],
  ['garden', /garden|\byard|jardin|patio/],
  ['school', /school|class|college|campus|universi|escuela|colegio|clase/],
  ['library', /librar|bibliotec/],
  ['cafe', /cafe|coffee/],
  ['beach', /beach|ocean|\bsea\b|playa|\bmar\b/],
  ['gym', /\bgym|gimnasio|yoga/],
  ['doctor', /doctor|hospital|clinic|dentist|therap|medico|terapia/],
  ['store', /\bstore|\bshop|\bmall\b|\bmarket\b|tienda|\bsuper|mercado/],
  ['train', /\btrain\b|subway|\bbus\b|\bmetro\b|\btren\b|autobus/],
  ['plane', /plane|airport|\btrip\b|vacation|hotel|\bavion|aeropuerto|\bviaje/],
  ['car', /\bcar\b|\bdriv|truck|\bauto\b|\bcoche|\bcarro/],
  ['outdoors', /\bpark\b|\bparks\b|outside|outdoor|\btrail|\bhik|\bwoods\b|\blake\b|parque|afuera|bosque|\blago\b/],
  ['work', /\bwork|office|\bjob\b|trabajo|oficina/],
  ['home', /\bhome|\bhouse|apartment|\bcasa\b|departamento/],
];
const PEOPLE: [PictureName, RegExp][] = [
  ['dog', /\bdog|puppy|\bperr[oa]/],
  ['cat', /\bcat\b|\bcats\b|kitten|\bgat[oa]/],
  ['baby', /\bbaby|\bbebe/],
  ['coworkers', /cowork|\bteam\b|\bboss\b|colleague|\bequipo|\bcolega|\bjef[ea]\b/],
  ['family', /famil|\bmom\b|\bdad\b|mother|father|parent|sister|brother|\bgrand|\bkids\b|\bmama\b|\bpapa\b|\bherman|\babuel|\bhij[oa]/],
  ['on-your-own', /^(just )?me$|\balone\b|myself|\bsol[oa]\b/],
  ['group', /friends|\bgroup|everyone|\bamig[oa]s\b|\bgrupo|\btodos\b/],
];

const find = (among: [PictureName, RegExp][], text: string) => among.find(([, words]) => words.test(plain(text)))?.[0];

export const placePicture = (text: string): PictureName => find(PLACES, text) ?? 'somewhere';
export const peoplePicture = (text: string): PictureName => find(PEOPLE, text) ?? 'with-someone';
