// What GitHub tells the Slack channel about the demo. The server tells the rest itself, "Live" above all
// (deploy/demo/emotions-demo.sh), because only it knows what the demo really shows.
//
//   node scripts/demo/slack.mjs building|published|failed    with BY, WHAT and SHA, and the channel's address in HOOK
//
// Whatever Slack does, this ends well. A message is never worth a deployment. It never prints the address.
import { argv, env as around } from 'node:process';
import { pathToFileURL } from 'node:url';

const MESSAGES = {
  building: ['🛠️', 'Building', (whose) => `${whose} are being checked and built.`],
  published: ['📦', 'Published', () => 'The new version is ready. The demo will update by itself within about five minutes.'],
  failed: ['❌', 'Build failed', (whose) => `${whose} couldn't be published. The demo still shows the version before.`],
};

/** Words from a commit as plain words: on one line, short, and with nothing Slack would read as a link or a mention. */
export const plain = (text, most = 160) => {
  const line = String(text ?? '').replace(/[\p{Cc}\p{Cf}`]+/gu, ' ').replace(/ +/g, ' ').trim();
  const short = line.length > most ? `${line.slice(0, most - 1).trimEnd()}…` : line;
  return short.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
};

export function messageOf(kind, { by, what, sha }) {
  const [sign, title, words] = MESSAGES[kind];
  const whose = plain(by, 40) ? `${plain(by, 40)}'s changes` : 'The changes';
  const about = [plain(what) && `> ${plain(what)}`, /^[0-9a-f]{7,40}$/.test(sha ?? '') && `\`${sha.slice(0, 7)}\``];
  return [`${sign} *${title}*`, words(whose), ...about].filter(Boolean).join('\n');
}

/** Says what became of it, and never throws. One try: a second one after silence could say the same thing twice. */
export async function send(text, address, wait = 10_000) {
  if (!address) return 'No Slack address, so nothing was sent.';
  try {
    const answer = await fetch(address.trim(), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, unfurl_links: false, unfurl_media: false }),
      signal: AbortSignal.timeout(wait),
    });
    return answer.ok ? 'Sent.' : `Slack said ${answer.status}, so it was not sent.`;
  } catch {
    // Not the error itself: it can carry the address.
    return 'Slack could not be reached, so it was not sent.';
  }
}

if (argv[1] && import.meta.url === pathToFileURL(argv[1]).href) {
  const kind = argv[2];
  if (!Object.hasOwn(MESSAGES, kind ?? '')) console.log(`There is no message called ${kind}.`);
  else {
    const text = messageOf(kind, { by: around.BY, what: around.WHAT, sha: around.SHA });
    console.log(`${text}\n\n${await send(text, around.HOOK)}`);
  }
}
