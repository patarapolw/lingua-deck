# Development

## Setup

- Node 24 and pnpm. The pnpm version is pinned in `package.json` (`packageManager`), so `corepack enable` picks it up.
- `pnpm install`, then `pnpm start` and open the app in Expo Go.

## Commands

| Command | What it does |
|---|---|
| `pnpm start` | Start the dev server (Expo Go on the phone) |
| `pnpm test` | Run the Jest tests once (`pnpm test:watch` to keep watching) |
| `pnpm lint` | ESLint, including the project's own rules |
| `pnpm exec tsc --noEmit` | Typecheck |
| `pnpm expo install <package>` | Add a dependency at the version that matches the Expo SDK |
| `pnpm dlx expo-doctor` | Check dependencies and config |

CI (`.github/workflows/ci.yml`) runs install, typecheck, lint and tests on every push and pull request.

### Adding a dev dependency on Windows

`pnpm expo install <package> -- --dev` loses the `--dev` flag on Windows, both in Git Bash and in PowerShell with the docs' `"--" --dev` form, so the package lands in `dependencies`. Move it to `devDependencies` by hand, then run `pnpm install`.

`pnpm expo install` can also leave `node_modules` incomplete ("Failed to resolve plugin for module expo-router"). Running `pnpm install` again fixes it.

### Dependency build scripts

pnpm runs dependencies' install scripts only when they're allowed in `pnpm-workspace.yaml` (`allowBuilds`). `@parcel/watcher` is denied because it ships prebuilt binaries. If an install fails with `ERR_PNPM_IGNORED_BUILDS`, decide with `pnpm approve-builds <pkg>` or `pnpm approve-builds '!<pkg>'`.

## Tests

- Jest with the `jest-expo` preset and `@testing-library/react-native`.
- Put a module's unit tests next to it, as `<name>.test.ts`.
- Put screen tests in `test/app/`. Any file under `src/app/` becomes a route, so tests can't live there.
- Put test data in `test/fixtures/`. Never use personal study data.

## Lint rule: no language codes in shared code

`local/no-language-literals` (in `eslint-rules/`) reports string literals that are language codes, so shared code can't assume a language. A language code here is a BCP 47 tag: an ISO 639 language, an optional ISO 15924 script and an optional ISO 3166-1 region, such as `ko`, `yue`, `zh-TW` or `zh-Hant-TW`. Codes are checked against the ICU data built into Node, so the project keeps no list of codes.

Language codes are allowed in:

- `src/languages/<language>/`
- `src/languages/registry.ts`
- test files

Anywhere else, get the language from the lesson or the user and ask its `LanguageSupport`.

After changing a rule in `eslint-rules/`, run `pnpm lint --no-cache` once. `expo lint` caches results in `.expo/cache/eslint/` and doesn't notice that a rule changed.

`'new'` (Newari) is never reported, since it's a card status. That list (`NOT_LANGUAGES` in `eslint-rules/language-tags.ts`) is for core terms only.

Some real codes are also ordinary words or names, such as `id`, `no`, `to`, `sm`, `lg` and `run`. Where one of these isn't a language, add `// eslint-disable-next-line local/no-language-literals`. The unknown language `'und'` (and `'und-Hani'` and similar) is never reported, since it names no language. Uppercase-first strings (`'OK'`), variants (`en-hello`) and codes with a made-up script or region (`zh-XX`) are not reported.
