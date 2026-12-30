# Contributing

Read [AGENTS.md](AGENTS.md) first. Its rules are for people too: what the app must never do, how it
should look and sound, and how to name a branch.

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

There is no automatic formatter. Match the file you are in.

## Things that need more care

- **Words.** Ids are saved in people's check-ins and never change. See
  [docs/vocabulary.md](docs/vocabulary.md).
- **Storage.** A change must open what every earlier version saved. Add a new migration, never edit
  one that shipped, and extend `__tests__/savedForever.test.ts`.
- **Text.** Every string exists in English and Spanish, under the same key.
- **Dependencies.** Ask before adding one. Everything added is weight someone downloads.
