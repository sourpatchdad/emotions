# Architecture

An Expo app in TypeScript. One set of screens runs on iOS, Android and the web. There is no server.

```
src/
  app/        The tabs, and the pages that open over them
  domain/     What a check-in is, dates, filters and the words. No React, no storage
  storage/    Keeping check-ins: one contract, two stores, one provider
  features/   checkin, wheel, journal, patterns, sharing, backup, settings, help
  ui/         Shared pieces with no knowledge of a feature
  i18n/       Text in English and Spanish
  settings/   Preferences kept on the device
  theme/      Color, type and spacing
```

`domain` imports nothing from the rest. `features` use `domain`, `storage` and `ui`. A feature may use
the wheel's colors and the word finder. Otherwise features reach each other through `src/app/shell.ts`.

`modules/privacy-cover` is the one part written in Swift. It lays the opening screen over the app as soon as it is not the one in use,
so that is what iOS shows among the open apps, also under Control Center or a question of iOS, and fades it out as the app comes back. It is not in `src`, because a page of React Native lies under an open
sheet. Expo links it into an iPhone build by itself. Nothing in a browser or in Expo Go has it, so only a build on a phone shows it.

A file ending in `.web.ts` or `.web.tsx` replaces its neighbor in the web build.

## Where a visual change goes

| To change | Go to |
|---|---|
| A color, a size of type, a space, a corner | `src/theme/index.ts`, for light and for dark |
| The colors of the feelings | `src/features/wheel/wheelColors.ts` |
| The land, the hours and their light | `src/ui/art/places.ts` and `src/features/checkin/World.tsx` |
| The small skies beside a time of day | `src/ui/TimeMark.tsx` |
| A check-in's painting | `src/features/journal/EntryPainting.tsx` |
| A section of the journal | `src/features/journal/EntryRow.tsx` |
| A picture on an empty page | `docs/design/pictures`, then `npm run pictures` |
| An icon | `src/ui/Icons.tsx` |
| A button, a pill, the search field, a page that opens over another | `src/ui` |
| Words on the screen | `src/i18n/locales/en` and `es`, both |

None of these saves, reads or shares a check-in, and `__tests__/designRules.test.ts` keeps most of it that way. The
wheel's turning and tapping (`EmotionWheel.tsx`, `wheelScene.ts`) and how the check-in screen fits
(`checkin/fit.ts`) are not only looks: read AGENTS.md first.

## A check-in

`src/domain/checkIn.ts` holds the type and every rule about it: limits, trimming, what counts as empty.

Each check-in has a list of entries, and each entry holds a feeling, a sensation or both. Earlier
versions always saved a feeling with a body signal inside it. New check-ins save each word as its own
entry, so a sensation says nothing about a feeling. Read them through `feelingsOf` and
`sensationsOf`, which work for both.

## Storage

`src/storage/store.ts` is the contract: list, save, update, remove, restore.

- **Phones** (`sqlite/`): numbered migrations run once each, in a transaction. Shipped ones never change.
- **Web** (`indexeddb/`): one record for each check-in. A save resolves when the browser reports the
  whole transaction finished. Tabs tell each other about changes.

Before this version the web kept everything as one text in `localStorage`. The first start reads it,
adds what is missing in one transaction and reads the result back. The old text stays. An edited or
deleted check-in is also removed from it, unless that text cannot be read. Nothing deleted comes back either way.

If saved data cannot be read, the app says so and writes nothing over it.

## What is not saved yet

`storage/unsaved` keeps a check-in that was started, and changes to a saved one, until they are saved,
discarded or deleted. `features/checkin/draft.ts` and `ui/entry/useEdits.ts` use it. Nothing opens because of
it: kept changes show when the person opens that check-in again, with a line that says so.

- **Phones**: one place for each, in the settings store.
- **Web**: each tab writes under its own id and holds a Web Lock with that id while it is open. A lock that is
  free means the tab is gone, and the next tab that has nothing of its own takes over what it left, the newest
  first. The id is put in `sessionStorage` only as the page leaves, so a reload finds it and a duplicated tab
  does not. A duplicated tab starts empty. A tab the browser ended without notice looks for its own old id first.
- **Web without locks** (plain http on another machine): a tab cannot tell whether another one is open. A
  tab whose text was taken puts it back, so it may show twice and is not lost.

### Changed in two places

Each changed field (note, who, where, time, feelings, sensations) remembers what was saved when the change
began. When the check-in on the page is saved somewhere else:

- a field changed only there shows the new value, and one changed only here stays,
- a field that now says the same in both is no change,
- a field changed in both is a conflict. Both values stay, on the page and in the kept changes, and nothing can be
  saved or shared until the person keeps the saved one, theirs, or both notes together (`ui/entry/Conflicts.tsx`).

A page can be behind without knowing it. So `update` takes the check-in as the person saw it, compares inside
the same transaction, and throws `CheckInChangedError` rather than replace something newer.

A check-in deleted somewhere else while it has unsaved changes here stays on the page, which offers to save it
again. Nothing of it is kept on the device until then.

Only `EntrySheet` edits a saved check-in, so no two pages in a tab hold changes to the same one.

## From one page to another

`app/shell.ts` is what any page can ask of the app. `showInJournal(filter, from)` opens the journal on some
check-ins, and `from` says who asked: Patterns, or a saved check-in. Only a saved check-in asks today: Patterns lists its check-ins on its own page. The journal then remembers how it was (filter,
view and place in the list) and offers the way back until its filter is empty. Each step remembers the one before.
Patterns stays mounted, so its month, what is open and its place are as they were left.

### The browser's Back button

A page over the page, an opened family, a journal opened from somewhere, and each other tab the person came
from are layers. `useBrowserBack(active, level, leave)` adds one, and `ui/backStack.ts` keeps the browser's
history as long as the stack of layers:

- Back leaves the layer on top, the same way its own button does. A page with unsaved changes asks first, and
  stays if the person wants to keep them.
- Closing a layer in the app takes its entry back out, so Back is never pressed for nothing.
- With no layer left, Back leaves the site. Each tab counts once, so there are at most two to go through.
- Forward has nothing to open again and returns to where it was. After a reload, one press may then not reach another
  site further ahead.
- If the browser has been told not to show this site's questions, a page with unsaved changes closes and keeps them.
  They are there when it is opened again.
- After a reload nothing is open, and the history goes back to its first entry.

The address never changes. History holds a number for each entry and nothing about a check-in. On phones the
hook does nothing: iOS and Android have their own way back.

## Sharing

`ShareSheet` copies the check-ins when it opens and makes everything from that copy, so a change in another tab
cannot get between the preview and the tap. It says so when the copy is no longer the newest and offers the newest.
From a check-in with unsaved changes the person first chooses to save and share, or to share the page as it is.
Notes, people, places and exact times start switched off (`TO_START` in `sharing/contents.ts`), every time.
On the web, one check-in as a picture is a square with its own painting (`sharing/card.ts`). The painting is drawn from
what is switched on too: without times its light stands at noon, and without feelings its sky is plain and the body is gray.

Write a date of more than one part with `dayFormat` (`src/i18n/dayFormat.ts`). Some iPhones put a Spanish date in the order of an English one.

## A tab running the earlier version

The first start also remembers a fingerprint of each check-in it moved. A tab still running the earlier
version can go on writing to the old text. What it says is taken in at the next start, and before anything is
changed here:

| In the old text | What happens here |
| --- | --- |
| A check-in never seen before | It is added. |
| New words, time or star on one that was moved | They are taken in, unless that check-in was changed or deleted here. |
| A form of a check-in that was already taken in once | Nothing. An older text put back does not undo newer words. |
| A check-in with none of its feelings | The full one here stays. The earlier version never saved one without a feeling, so the text is damaged. |
| A check-in missing, or the whole text empty or gone | Nothing is deleted. |
| A check-in that lost some of its feelings | Taken in. The earlier version could take feelings away, and nothing tells the two apart. |
| Text that cannot be read | Ignored once this browser holds any check-in of its own. On the first start the app says so and stops. |

A check-in missing from the old text may have been deleted in the earlier version, or the text may be
incomplete. Nothing in it tells the two apart, so the check-in stays, and one deleted only in such a tab shows
until it is deleted here. Deleting here is final: the old text can never bring that check-in back.

What this cannot do, found by running the earlier version's own storage code against this one:

- **Some feelings gone.** A check-in that comes back with only some of its feelings is taken in as an edit. The earlier
  version writes the whole text at once, so in practice a person removed them. If they then put back exactly what was
  there, in the old tab, that is taken for an older text and passed over.
- **The same moment.** An edit an old tab saves to a check-in in the few milliseconds between a change to it here and
  its removal from the old text is lost. One person would have to press Save in two windows at once.
- **Hours later.** An old tab that edits a check-in changed here since is told it could not save, and its page keeps
  the words so they can be copied. An old tab that deletes one deletes it only from its own list.
- **A crash between the two steps** leaves the old text holding a check-in that was changed or deleted here. It is never
  shown here, and an edit an old tab makes to it is passed over.

An independent review rated each of these low: none loses a check-in in ordinary use, and closing the gap in time would
mean removing the old words before the new ones are known to be safe. All of it ends when the old tab is reloaded.

If the browser drops the connection, the next save opens a new one.

`CheckInsProvider` holds the list in memory and runs operations one at a time. Nothing appears in the
list before the store has it.

`__tests__/stores.test.ts` runs the same tests against both stores.

## The wheel

- `wheelGeometry.ts`: where each word sits, on the whole wheel and with a family open.
- `wheelLabels.ts`: fits each word into its wedge, from measured letter widths.
- `wheelScene.ts`: everything drawn at one moment, and how to go from one moment to the next.
- `wheelSelection.ts`: what is picked. Plain functions, no React.
- `EmotionWheel.tsx`: drawing, gestures, keyboard and screen readers.

On a wheel narrower than 350 points an opened feeling keeps 44 points for each word, and the wheel turns to
the rest:

![Joy opened on a narrow phone, turned to its last words, and in Spanish in dark mode.](images/narrow-phone.png)

### The words over it

`checkin/Stage.tsx` sets everything above the wheel without anything to scroll. It lays the words out at their own
height, measures them before they are painted, and looks for the roomiest way to set the page that fits. The ways are
tried by halves, at most six in a row: React closes an app that lays itself out fifty times without a pause. The ways
and their order are plain data in `checkin/fit.ts`. The wheel is not part of it: its size comes from the window and
the text size alone, and it is not drawn again while the words find their place.

### Paintings

`ui/art` draws the land, the lights and the rings from numbers. `checkin/World.tsx` uses it over the wheel and
`journal/EntryPainting.tsx` for one check-in: along the foot of its own page, and in the journal faded into the corner of
its section, in colors `underInk` keeps readable under words. A painting is worked out from the check-in each time and never stored, so
backups, sharing and the database know nothing about it.

Rotation is an `Animated.Value` on the native driver. The angle and the layout in flight live in refs,
so a finger never waits for a render.

## Saved copies

`src/features/backup/backupFile.ts` writes version 2 and reads versions 1 and 2. A copy from a newer
version is refused with a message to update. Restoring adds check-ins that are missing and changes
none that are there.
