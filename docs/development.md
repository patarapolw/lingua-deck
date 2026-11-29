# Development

## Setup

- Node 24, and pnpm from its [official install script](https://pnpm.io/installation) (corepack isn't needed). The version is pinned in `package.json` (`packageManager`, 12.23.0), and pnpm switches to it on its own; CI installs it with `pnpm/action-setup`.
- `pnpm install`, then `pnpm start` and open the app in Expo Go.

## Commands

| Command                       | What it does                                                             |
| ----------------------------- | ------------------------------------------------------------------------ |
| `pnpm start`                  | Start the dev server (Expo Go on the phone)                              |
| `pnpm test`                   | Run the Jest tests once (`pnpm test:watch` to keep watching)             |
| `pnpm lint`                   | ESLint, including the project's own rules                                |
| `pnpm format`                 | Format every file with Prettier (`pnpm check:format` checks, as CI does) |
| `pnpm exec tsc --noEmit`      | Typecheck                                                                |
| `pnpm expo install <package>` | Add a dependency at the version that matches the Expo SDK                |
| `pnpm dlx expo-doctor`        | Check dependencies and config                                            |

CI (`.github/workflows/ci.yml`) runs install, typecheck, lint and tests on every push and pull request.

### Adding a dev dependency on Windows

`pnpm expo install <package> -- --dev` loses the `--dev` flag on Windows, both in Git Bash and in PowerShell with the docs' `"--" --dev` form, so the package lands in `dependencies`. Move it to `devDependencies` by hand, then run `pnpm install`.

`pnpm expo install` can also leave `node_modules` incomplete ("Failed to resolve plugin for module expo-router"). Running `pnpm install` again fixes it.

### Dependency build scripts

pnpm runs dependencies' install scripts only when they're allowed in `pnpm-workspace.yaml` (`allowBuilds`). `@parcel/watcher` is denied because it ships prebuilt binaries.

If an install fails with `ERR_PNPM_IGNORED_BUILDS`, decide with `pnpm approve-builds <pkg>` or `pnpm approve-builds '!<pkg>'`.

## SQL files

The schema's migrations are `.sql` files in `src/data/migrations/`, imported as strings (`import v1 from './migrations/v1.sql'`), so the editor highlights and formats them as SQL. Each place that loads app code turns a `.sql` file into its text:

- the app: `metro.transformer.ts`, set up in `metro.config.ts`
- Jest: `test/sql-transform.ts`
- scripts: `scripts/run-ts.mts`
- TypeScript: `declare module '*.sql'` in `src/modules.d.ts`

After changing `metro.transformer.ts` or `metro.config.ts`, start Metro once with `pnpm start --clear`, since Metro caches transformed files. Editing a `.sql` file rebuilds on its own.

`metro.config.ts`, `metro.transformer.ts` and `test/sql-transform.ts` are loaded by Node itself, which strips their types (Node 24), not compiled: use only syntax Node can strip (no `enum` or `namespace`), and name files in full in imports (`./metro.transformer.ts`).

Never edit a migration that has shipped; add the next one. Prettier (with `prettier-plugin-sql`) formats them, as it does every file; VS Code formats on save.

## Checking against real lingua_srs data

`pnpm check:legacy <file>` converts real data from the old app on this computer and prints:

- the conversion report and row counts
- each lesson's Due/New, checked against the old app's own count
- today's limits per language
- recent activity

`<file>` is either a lingua_srs backup file, or a phone's `FlutterSharedPreferences.xml` plus an optional `lesson_markdown.tar` of its lesson files.

To pull from a phone with the old app's debuggable build installed:

```bash
adb exec-out run-as cc.polv.lingua.srs cat shared_prefs/FlutterSharedPreferences.xml > FlutterSharedPreferences.xml
adb exec-out run-as cc.polv.lingua.srs tar cf - -C files lesson_markdown > lesson_markdown.tar
```

Keep this data outside the repo, and never pull the `FlutterSecure*` files, which hold secrets.

## Tests

- Jest with the `jest-expo` preset and `@testing-library/react-native`.
- Put a module's unit tests next to it, as `<name>.test.ts`.
- Put screen tests in `test/app/`. Any file under `src/app/` becomes a route, so tests can't live there.
- Put test data in `test/fixtures/`. Never use personal study data.
- Code that uses the database runs against Node's built-in SQLite (`test/support/node-database.ts`), with the app's real schema and SQL.

## Lint rule: no language codes in shared code

`local/no-language-literals` (in `eslint-rules/`) reports string literals that are language codes, so shared code can't assume a language.

A language code here is a BCP 47 tag: an ISO 639 language, an optional ISO 15924 script and an optional ISO 3166-1 region, such as `ko`, `yue`, `zh-TW` or `zh-Hant-TW`. Codes are checked against the ICU data built into Node, so the project keeps no list of codes.

Language codes are allowed in:

- `src/languages/<language>/`
- `src/languages/registry.ts`
- test files

Anywhere else, get the language from the lesson or the user and ask its `LanguageSupport`.

After changing a rule in `eslint-rules/`, run `pnpm lint --no-cache` once. `expo lint` caches results in `.expo/cache/eslint/` and doesn't notice that a rule changed.

`'new'` (Newari, a card status) and `'id'` (Indonesian, the key column) are never reported. That list (`NOT_LANGUAGES` in `eslint-rules/language-tags.ts`) is for core terms only.

Some real codes are also ordinary words or names, such as `no`, `to`, `sm`, `lg` and `run`. Where one of these isn't a language, add `// eslint-disable-next-line local/no-language-literals`.

The unknown language `'und'` (and `'und-Hani'` and similar) is never reported, since it names no language. Uppercase-first strings (`'OK'`), variants (`en-hello`) and codes with a made-up script or region (`zh-XX`) are not reported.
