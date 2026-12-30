import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { Picture, type PictureName } from '../src/ui/art/Picture';
import { PICTURES } from '../src/ui/art/pictures';

const LIBRARY = path.join(__dirname, '..', 'docs', 'design', 'pictures');
const groups = fs.readdirSync(LIBRARY, { withFileTypes: true }).filter((d) => d.isDirectory());
const pictures = groups.flatMap((g) => fs.readdirSync(path.join(LIBRARY, g.name)).map((f) => `${g.name}/${f}`));

/** What a phone can draw. A filter, a style sheet or a photo would leave a hole in the picture. */
const DRAWABLE = ['svg', 'defs', 'clipPath', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon'];

describe('The picture library', () => {
  it.each(pictures)('%s can be drawn on a phone', (file) => {
    const svg = fs.readFileSync(path.join(LIBRARY, file), 'utf8');
    const other = [...svg.matchAll(/<([a-zA-Z]+)/g)].map((m) => m[1]).filter((tag) => !DRAWABLE.includes(tag));
    expect({ file, cannotBeDrawn: [...new Set(other)] }).toEqual({ file, cannotBeDrawn: [] });
    expect(svg).toMatch(/^<svg[^>]* viewBox="[\d. ]+"/);
    expect(svg).not.toMatch(/href=|url\((?!#)|style=/);
  });

  it.each(Object.keys(PICTURES) as PictureName[])('%s in the app is the one in the library', (name) => {
    const files = pictures.filter((file) => path.basename(file) === `${name}.svg`);
    // The app knows a picture by its name alone, so no two groups share one.
    expect(files).toHaveLength(1);
    const drawn = fs.readFileSync(path.join(LIBRARY, files[0]), 'utf8').trim();
    // When this fails, run: npm run pictures
    expect(PICTURES[name] === drawn).toBe(true);
  });

  it.each(Object.keys(PICTURES) as PictureName[])('%s draws, and a screen reader skips it', async (name) => {
    let page!: ReturnType<typeof create>;
    await act(async () => void (page = create(<Picture name={name} />)));
    const tree = page.toJSON() as { props: Record<string, unknown> };
    expect(tree.props['aria-hidden']).toBe(true);
    expect(JSON.stringify(tree)).toContain('RNSVGPath');
    await act(async () => page.unmount());
  });
});
