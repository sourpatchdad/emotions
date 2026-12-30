import { useEffect, useState } from 'react';
import { getLocales } from 'expo-localization';
import type { Contents, Translate } from './contents';
import { PictureTooLongError, makeReportFile, type Format, type ReportFile } from './reportFile';

type Made = { contents: Contents; format: Format; file?: ReportFile; problem?: 'tooLong' | 'notMade' };

/** Changes come in bursts: a few switches, a sentence being typed. */
const PAUSE = 300;

/**
 * The picture or PDF of these contents, made ahead of the tap: a browser opens its share sheet only
 * straight from one. Null while it is being made, so an earlier version can never be sent.
 */
export function useReportFile(format: Format, contents: Contents, t: Translate): Made | null {
  const [made, setMade] = useState<Made | null>(null);

  useEffect(() => {
    if (format === 'text' || contents.count === 0) return;
    const stop = new AbortController();
    let file: ReportFile | undefined;
    const make = async () => {
      try {
        const next = await makeReportFile(format, contents, { t, region: getLocales()[0]?.regionCode, signal: stop.signal });
        if (stop.signal.aborted) return next.release();
        file = next;
        setMade({ contents, format, file });
      } catch (cause) {
        if (stop.signal.aborted) return;
        setMade({ contents, format, problem: cause instanceof PictureTooLongError ? 'tooLong' : 'notMade' });
      }
    };
    const timer = setTimeout(() => void make(), PAUSE);
    return () => {
      clearTimeout(timer);
      stop.abort();
      file?.release();
      setMade(null);
    };
  }, [format, contents, t]);

  return made?.contents === contents && made.format === format ? made : null;
}
