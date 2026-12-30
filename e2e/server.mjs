// Serves the web build for the browser tests: node e2e/server.mjs [folder] [port]
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const [site = 'dist', port = '8099'] = process.argv.slice(2);
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.webmanifest': 'application/manifest+json',
};
if (!existsSync(join(site, 'index.html'))) {
  console.error(`There is no web build in "${site}". Run "npm run build:web" first.`);
  process.exit(1);
}
createServer((req, res) => {
  const asked = join(site, normalize(decodeURIComponent(new URL(req.url, 'http://localhost').pathname)));
  const file = existsSync(asked) && statSync(asked).isFile() ? asked : join(site, 'index.html');
  res.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
  createReadStream(file).pipe(res);
}).listen(Number(port), '127.0.0.1');
