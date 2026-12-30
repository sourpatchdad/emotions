// One file per part of the app and language. __tests__/locales.test.ts keeps the two in step.
import enCommon from './en/common.json';
import enCheckin from './en/checkin.json';
import enJournal from './en/journal.json';
import enPatterns from './en/patterns.json';
import enSharing from './en/sharing.json';
import enSettings from './en/settings.json';
import enHelp from './en/help.json';
import esCommon from './es/common.json';
import esCheckin from './es/checkin.json';
import esJournal from './es/journal.json';
import esPatterns from './es/patterns.json';
import esSharing from './es/sharing.json';
import esSettings from './es/settings.json';
import esHelp from './es/help.json';

export const en = { ...enCommon, ...enCheckin, ...enJournal, ...enPatterns, ...enSharing, ...enSettings, ...enHelp };
export const es = { ...esCommon, ...esCheckin, ...esJournal, ...esPatterns, ...esSharing, ...esSettings, ...esHelp };
