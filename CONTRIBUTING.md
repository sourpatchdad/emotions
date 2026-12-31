# Contributing

Read [AGENTS.md](AGENTS.md) first. Its rules are for people too: what the app must never do, how it
should look and sound, and how to name a branch.

When something is finished, `npm run demo -- on` does the rest: it puts the branch on the web demo and opens the pull request, and
GitHub merges it into `main` once every check has passed. `npm run demo -- try` puts it on the demo only
([docs/demo-deployments.md](docs/demo-deployments.md)). What needs Nathan is in `.github/CODEOWNERS`. No merge changes the app on
anyone's phone, and only Nathan decides on a new version for it. AGENTS.md, "Three places the app runs", says what
each place is for and where its check-ins are.

## Make a change

1. Branch from `main`: `feature/`, `fix/`, `design/`, `docs/` or `chore/`, then one to five plain words.
2. `npm ci`, then `npx expo start`.
3. Write a test for what changes. Use made-up check-ins only, never a real one.
4. Look at the screen at phone size, in light, dark and Spanish.
5. Run `npm run verify`.

`npm run verify` needs Google Chrome on the computer. To run its parts alone:

| Command | What it checks |
|---|---|
| `npm run typecheck` | Types |
| `npm run lint` | Lint, with no warnings allowed |
| `npm test` | Unit and screen tests |
| `npm run build:web` | The web build, into `dist` |
| `npm run test:web` | The built web app in Chrome |

For a change to how the app looks, two quick ones come first:

| Command | What it does |
|---|---|
| `npm run look` | Pictures of every screen in light, dark and Spanish, into `test-results/look` |
| `npm run verify:design` | Colors, type, pictures, words, wheel labels and screens, in under a minute |

To design with Claude Code on the web, read
[Designing with Claude Code on the Web](docs/designing-with-claude.md).

There is no automatic formatter. Match the file you are in.

## Things that need more care

- **Words.** Ids are saved in people's check-ins and never change. See
  [docs/vocabulary.md](docs/vocabulary.md).
- **Storage.** A change must open what every earlier version saved. Add a new migration, never edit
  one that shipped, and extend `__tests__/savedForever.test.ts`.
- **Text.** Every string exists in English and Spanish, under the same key.
- **Dependencies.** Ask before adding one. Everything added is weight someone downloads.
