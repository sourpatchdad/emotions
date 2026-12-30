import type { Contents, Translate } from './contents';

/** The share as plain text, oldest first. */
export function formatText(contents: Contents, t: Translate): string {
  const { title, range, opening, summary, days } = contents;
  const top = [title, range, opening && `\n${opening}`, summary.length > 0 && `\n${summary.join('\n')}`];
  const blocks = days.flatMap((day) => [
    ...(day.heading ? [day.heading] : []),
    ...day.checkIns.map((c) =>
      [
        c.time,
        c.feelings.length > 0 && t('share.feelings', { list: c.feelings.map((f) => f.name).join(', ') }),
        ...c.lines,
      ]
        .filter(Boolean)
        .join('\n'),
    ),
  ]);
  return [top.filter(Boolean).join('\n'), ...blocks].join('\n\n');
}
