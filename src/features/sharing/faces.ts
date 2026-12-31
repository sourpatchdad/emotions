// Advance widths of the faces a shared picture is set in, in thousandths of an em, measured from the bundled font
// files. A phone has no canvas to ask, so lines are broken from these. Letters that stand closer in a pair make a
// real line up to three hundredths shorter than the sum, so a line never runs over.
import type { Measure, ReportFont } from './report';

const LETTERS = " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~\u00a0¡¢£¤¥¦§¨\u00a9ª«¬\u00ae¯°±²³´µ¶·¸¹º»¼½¾¿ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿĀāĂăĄąĆćĈĉĊċČčĎďĐđĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĦħĨĩĪīĬĭĮįİıĲĳĴĵĶķĹĺĻļĽľŁłŃńŅņŇňŊŋŌōŎŏŐőŒœŔŕŖŗŘřŚśŜŝŞşŠšŢţŤťŦŧŨũŪūŬŭŮůŰűŲųŴŵŶŷŸŹźŻżŽž–—‘’‚“”„•…‹›€\u2122−";
const WIDTHS: Record<ReportFont, string> = {
  display: '8c 8c cx gt g4 kv ir 7x 8m 8m gg h3 8k 5u 8c eb go ci ft f6 g7 fo g0 el f6 g0 8c 96 hs h3 hs fh le ic fi j1 iw fa dw lj jv 6t 6o fp ci mi lj ly f8 ly fk f8 cx he ic ri ff fl f5 8c eb 8c e6 dw af dd fu da fu eb 7y fu el 78 6y c8 6e lo el f6 fu fu 9j b7 6o el c8 iw bo c8 cs 8n 7m 8n fz 8c 8c g4 g4 g4 g4 7m bc d2 m8 6m e6 h8 m8 e6 7q h3 9m 8o af el g2 8c 9q d2 7q e6 ky mr ms fh ic ic ic ic ic ic qo j1 fa fa fa fa 6t 6t 6t 6t iw lj ly ly ly ly ly gk ly he he he he fl fa fp dh dh dh dh dh dh mx da eb eb eb eb 78 78 78 78 g0 el f6 f6 f6 f6 f6 hb f6 el el el el c8 fu c8 ic dh ic dh ic dh j1 da j1 da j1 da j1 da iw fu iw fu fa eb fa eb fa eb fa eb fa eb lj fu lj fu lj fu lj fu jv el jv el 6t 78 6t 78 6t 78 6t 78 6t 78 dm e6 6o 6y fp c8 ci 6e ci 6e ci 6e ci 6e lj el lj el lj el lj el ly f6 ly f6 ly f6 rd p0 fk 9j fk 9j fk 9j f8 b7 f8 b7 f8 b7 f8 b7 cx 6o cx 9q cx 6o he el he el he el he el he el he el ri iw fl c8 fl f5 cs f5 cs f5 cs kk oq 7n 7n 7n d7 d7 d7 8c p0 9q 9q g4 ih ge',
  regular: '6m 7q 8h he hj k6 pf 3s 9w 9w bh el 5t 9o 4z c0 gi 97 g4 gf fj fp fx d2 h3 g4 6f 79 el el el dv q3 fz ha h1 ic fm ek hw il 7s b8 gw d0 nj j0 hy fe i4 h1 gt dx i5 fn ou hu f9 gg 8s c0 7w el k5 90 fb gh ec gh ea 9j fp gs 8a 8q fo 7s q0 gs f7 g9 g9 a2 em ag gu dz k5 e8 cy d7 9o 7s 9o el 6m 7q e9 fp go f9 7s go ae j6 fb fw el j6 bi 9h el b5 b6 90 gu go 4z 8o 77 f7 fw on px sm dv fz fz fz fz fz fz nd h1 fm fm fm fm 7s 7s 7s 7s ic j0 hy hy hy hy hy el hy i5 i5 i5 i5 f9 fe h2 fb fb fb fb fb fb nj ec ea ea ea ea 8a 8a 8a 8a fl gs f7 f7 f7 f7 f7 el f7 gu gu gu gu cy go cy fz fb fz fb fz fb h1 ec h1 ec h1 ec h1 ec ic gh ic gh fm ea fm ea fm ea fm ea fm ea hw fp hw fp hw fp hw fp il gs il gs 7s 8a 7s 8a 7s 8a 7s 8a 7s 8a j0 h0 b8 8q gw fo d0 7s d0 7s d0 7s d0 7s j0 gs j0 gs j0 gs j0 h8 hy f7 hy f7 hy f7 od nf h1 a2 h1 a2 h1 a2 gt em gt em gt em gt em dx ag dx ag dx ag i5 gu i5 gu i5 gu i5 gu i5 gu i5 gu ou k5 f9 cy f9 gg d7 gg d7 gg d7 d5 k5 5x 5x 6j b6 b1 c4 7o f2 a5 a5 h1 iq el',
  medium: '6s 7w 9e i0 i8 km q0 4a ae ae bf eq 6c 9z 5e ch gy 9i gf gs fy fw gb de hg gh 6v 7t eq eq eq e3 r4 gk hl ha io fx eu ia j1 83 bp hg db nv je ie fp ii he h7 ea il g4 ph ic fp gw 98 ch 8i eq kn 9f fp gq ei gq eh 9t fw h0 8n 8z g0 83 q5 h0 ff gk gk af en ao h3 e6 kj eq de df a6 83 a6 eq 6s 7w eg g5 go fp 83 go b1 jf fp gi eq jf bt a1 eq b9 bb 9f h3 go 5e 8p 7b ff gi pk qj ta e3 gk gk gk gk gk gk nv ha fx fx fx fx 83 83 83 83 io je ie ie ie ie ie eq ie il il il il fp fp hh fp fp fp fp fp fp nq ei eh eh eh eh 8n 8n 8n 8n fo h0 ff ff ff ff ff eq ff h3 h3 h3 h3 de go de gk fp gk fp gk fp ha ei ha ei ha ei ha ei io gq io gq fx eh fx eh fx eh fx eh fx eh ia fw ia fw ia fw ia fw j1 h0 j1 h0 83 8n 83 8n 83 8n 83 8n 83 8n jr hm bp 8z hg g0 db 83 db 83 db 83 db 83 je h0 je h0 je h0 je hg ie ff ie ff ie ff ol nh he af he af he af h7 en h7 en h7 en h7 en ea ao ea ao ea ao il h3 il h3 il h3 il h3 il h3 il h3 ph kj fp de fp gw df gw df gw df dr kn 6m 6m 72 c8 c3 d2 89 gg ac ac ha j3 eq',
  strong: '6x 81 a1 ig ip ky qf 4o as as be eu 6p a7 5p ct ha 9q gm h2 g9 g1 gm dm hq gq 77 87 eu eu eu e8 rv h0 ht hg iw g4 f1 ik jc 8a c1 hu dj o3 jo ip fx it hn hh ej iw gg pw io g0 h7 9i ct 8y eu l0 9q g0 gw em gw em a1 g1 h6 8w 95 g8 8a q9 h6 fl gr gr ao en au h9 eb kt f2 dp dm aj 8a aj eu 6x 81 ek gg go g0 8a go bh jl g0 gx eu jl c1 af eu bb be 9q h9 go 5p 8q 7e fl gx q8 qz tr e8 h0 h0 h0 h0 h0 h0 o8 hg g4 g4 g4 g4 8a 8a 8a 8a iw jo ip ip ip ip ip eu ip iw iw iw iw g0 fx hr g0 g0 g0 g0 g0 g0 nu em em em em em 8w 8w 8w 8w fp h6 fl fl fl fl fl eu fl h9 h9 h9 h9 dp go dp h0 g0 h0 g0 h0 g0 hg em hg em hg em hg em iw gw iw gw g4 em g4 em g4 em g4 em g4 em ik g1 ik g1 ik g1 ik g1 jc h6 jc h6 8a 8w 8a 8w 8a 8w 8a 8w 8a 8w ka i1 c1 95 hu g8 dj 8a dj 8a dj 8a dj 8a jo h6 jo h6 jo h6 jo hm ip fl ip fl ip fl or ni hn ao hn ao hn ao hh en hh en hh en hh en ej au ej au ej au iw h9 iw h9 iw h9 iw h9 iw h9 iw h9 pw kt g0 dp g0 h7 dm h7 dm h7 dm e7 l0 73 73 7f cz ct dq 8n hf ag ag hg jb eu',
};

const tables = new Map<ReportFont, Map<string, number>>();
function tableOf(font: ReportFont) {
  let table = tables.get(font);
  if (!table) {
    const widths = WIDTHS[font].split(' ').map((n) => parseInt(n, 36));
    tables.set(font, (table = new Map([...LETTERS].map((ch, i) => [ch, widths[i]]))));
  }
  return table;
}

/** What joins the sign before it: accents, the shades and joins of an emoji. */
const JOINS = /[\p{M}\p{Cf}\u{1F3FB}-\u{1F3FF}]/u;
/** A sign these faces do not have comes from another one. None is wider than an emoji. */
const OTHER = 1300;

export const measure: Measure = (text, font, size) => {
  const table = tableOf(font);
  let sum = 0;
  for (const ch of text.normalize('NFC')) sum += table.get(ch) ?? (JOINS.test(ch) ? 0 : OTHER);
  return (sum * size) / 1000;
};
