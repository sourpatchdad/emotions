# Dependency advisories

`npm audit --omit=dev` reports seven packages. Three have advisories of their own and four are listed because
they depend on those. Checked again on December 31, 2026, against the versions in `package-lock.json`.

**None of the affected code is in the app a person runs.** Unminified iOS and Android bundles and the web
build were searched for the packages' names and functions, and none was found. `react-native-svg` ships, but not the
part of it that loads `css-select`.

## The seven, one by one

| Package | Severity | Why it is listed | In the app? | Compatible fix today | What is left |
|---|---|---|---|---|---|
| `css-what` 6.2.2 | Moderate, 5.3 | Three advisories of its own | No | None. Fixed in 8.1.0, and `css-select` 5 needs version 6 | Installed, never loaded by the app |
| `domutils` 3.2.2 | High, 7.5 | Six advisories of its own | No | None. Fixed in 4.1.0, and `css-select` 5 needs version 3 | Installed, never loaded by the app |
| `css-select` 5.2.2 | High, inherited | Uses the two above | No | None. Version 7 uses fixed versions, and `react-native-svg` 15.16.2, the latest, still asks for `^5.1.0` | Installed, never loaded by the app |
| `react-native-svg` 15.16.0 | Moderate, inherited | Its `react-native-svg/css` entry uses `css-select` | Yes, without that entry | None. npm offers 10.0.0, a breaking downgrade | None unless someone imports `react-native-svg/css` |
| `minimatch` 10.2.6 | Moderate, 5.4 | Two advisories of its own | No | None. Fixed in 11.0.8, and `@expo/fingerprint` asks for `^10.2.6` | Runs on a developer's computer, on this project's own file patterns |
| `@expo/fingerprint` 0.22.0 | Moderate, inherited | Uses `minimatch` | No. A build tool | None. It is the latest version | As above |
| `expo` 58.1.5 | Moderate, inherited | Includes `@expo/fingerprint` for its command line | Yes, without that tool | None. It is the latest version. npm offers 52.0.49, a breaking downgrade | As above |

## The advisories

| Advisory | Package | Severity | What it takes |
|---|---|---|---|
| GHSA-4x64-245j-54h4 | `css-what` | Moderate | A selector from someone else, written back out as CSS |
| GHSA-2xp8-p559-r942 | `css-what` | Moderate | Reading a very deeply nested selector |
| GHSA-9j36-46c5-8qff | `css-what` | Moderate | Writing out a very deeply nested selector |
| GHSA-42h4-gpjh-8xhf | `domutils` | High | `removeSubsets()` on a very large or deep document |
| GHSA-67qx-9g9r-35qr | `domutils` | High | `getFeed()` on a feed with nested items |
| GHSA-qx47-vpjg-465w | `domutils` | Moderate | `find()` on a very deep document |
| GHSA-f3vc-4w2g-4762 | `domutils` | Moderate | Reading the text of a very deep document |
| GHSA-5pwf-qwq7-cwxj | `domutils` | Moderate | `findOne()` and similar on a very deep document |
| GHSA-pvqx-4ghw-x6gp | `domutils` | Moderate | Comparing positions in a very deep document |
| GHSA-g3hv-75wg-m249 | `minimatch` | Moderate | A file pattern from someone else |
| GHSA-c859-jr93-m5j4 | `minimatch` | Moderate | `escape()` on text from someone else |

All of them need input from someone else. The app reads no SVG, CSS, HTML, feed or file pattern from
outside. The only file it opens is a saved copy, which is JSON.

## What was decided

- No downgrade. npm's own fixes would go back to `expo` 52 and `react-native-svg` 10.
- No forced versions through `overrides`. It would put packages together that their authors have not
  tested, to change code that does not run in the app.
- Do not import `react-native-svg/css`, and do not show an SVG from outside.
- Look again when `react-native-svg` moves to `css-select` 7, or Expo to `minimatch` 11.0.8 or later.

With development tools included, the audit lists 29 packages. The others belong to the test tools (Jest,
jsdom and what they use), which never reach a person. npm has a compatible update for some of the Jest
ones. It is left for a separate change.

## Proposed, not added

`expo-sharing` would let the Android app hand a picture to the share sheet. It shares text today, because React Native's own
sheet takes a file only on iOS, where the iPhone app uses it. [native-sharing.md](native-sharing.md) has the details.

## Check it yourself

```
npm audit --omit=dev
npx expo export --platform android --platform ios --no-minify --no-bytecode --output-dir <a temporary folder>
grep -rcE "removeSubsets|getFeed|css-what|css-select|minimatch" <that folder>/_expo
```
