This is an Expo/React Native mobile application: a spaced-repetition app for learning languages from lessons, vocabulary and example sentences. It is a fresh start from [lingua_srs](https://github.com/patarapolw/lingua_srs) (a Flutter app).

Android is the main platform, and the web comes later. iOS is not tested: there is no iOS device, and iOS testing is not planned, so check changes on Android (and keep iOS-only code as it is, unverified).

On the web, Safari is not tested either, for the same reason, and Safari-only gaps are not planned work. There is no sync and no desktop build.

Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

This project uses pnpm (`pnpm-lock.yaml`). Don't use npm, yarn or bun, and don't commit their lockfiles.

```bash
pnpm expo install <package>  # ALWAYS use instead of pnpm add — resolves SDK-compatible versions
pnpm start                   # start the dev server (expo start)
pnpm lint                    # lint (expo lint)
pnpm format                  # format all files with Prettier (CI runs pnpm check:format)
pnpm exec tsc --noEmit       # typecheck
pnpm dlx expo-doctor         # diagnose dependency and config issues
pnpm expo install --fix      # fix incompatible package versions
```

Tests: `pnpm test` (Jest with `jest-expo`). Where tests go, and Windows install quirks: [docs/development.md](docs/development.md).

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Not used yet: the app is tried in Expo Go. When it is, use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required.

Run EAS CLI as `pnpm dlx eas-cli@latest <command>`; substitute that for bare `eas` in docs examples. Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `pnpm expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Conventions

- Commit messages are conventional commits with a scope and a detailed body, e.g. `feat(study): …` or `fix(lesson): …`. The scope is the area of the app; `git log` shows the ones in use.
- Name branches `<type>-<issue>-<what-it-does>`: the conventional commit type, the issue number when there is one, and a few lowercase hyphenated words, e.g. `fix-12-undo-review-count`. Claude agents prefix the name with `claude/`.
  - Cloud agents start on a generated branch name. Rename the branch to follow the convention before pushing it.
  - If the generated branch is already on the remote and can't be renamed, push to a new branch named by the convention instead, before opening a PR.
  - Once a PR is open, keep its branch as it is, whatever its name.
- Commit when a change is done, but push only when asked: pushes are batched to save CI runs.
- Until a commit is pushed, fold follow-up fixes into it: amend the last commit, or squash a fix into the commit it fixes, so history doesn't need rewriting before a push. Never rewrite pushed commits. Check with `git status -sb` (or `git log @{u}..`) which commits are unpushed.
- Commit only after typecheck, lint, the format check and tests pass.
- When reporting a commit, say whether its feature reaches the web demo.
  - Judge from the APIs and modules it uses (Expo's docs list platform support for each module), not by building or opening the web app each time.
  - When it won't reach the web, name what blocks it (a native-only module, a missing backend, CORS, a browser limit) and suggest options: a web alternative, an issue to open, or leaving it out of the demo.
  - The user decides; don't change the code for the web without asking.
- Every behavior change or bug fix needs a test.
- Lesson and vocabulary parsing lives in one module, and SRS scheduling in one module. Don't parse lesson syntax or schedule cards anywhere else.
- Pull requests are squash-merged, and the head branch is deleted on merge. The PR title becomes the commit on `main`, so it is a conventional commit too.
- A PR description says what the maintainer did (testing, decisions, edits), as the agent understood it, apart from what the agent did.
  - Call the maintainer "the maintainer", and "the maintainer, with a local agent session" for work done that way. Never "you", "the human partner" or "the learner".
  - The agent writing it says which it is: "the cloud agent" for a cloud session, "the local agent" for one on the maintainer's machine.
  - Local testing (on a device, in a browser, by hand) holds for the commit it was done on. Say which commit was tested, and once later commits change code, list them as not tested there.
- Track bugs and planned work in GitHub Issues, not in the repo. Keep the number of open issues small: list related gaps as a checklist in one issue, and don't open sub-issues unless asked.
- Keep Markdown paragraphs and list items short, one topic each. Split a long one into paragraphs, a list or sub-items.
- Keep `README.md` short; put detail in `docs/`.
- Don't commit machine-specific paths, personal study data, or secrets.

## Languages

- There is no default language. When a lesson's language is unknown, use `'und'` (BCP 47 "undetermined", e.g. `'und-Hani'` for Han-only text) or ask the user; never fall back to Korean or any other language.
  - `und` is never spoken: text-to-speech is off for it, so text is never read in a guessed voice.
- Language code literals (`'ko'`, `'zh'`, `'ja'`, `'en'`, …) appear only in `src/languages/<language>/`, the language registry (`src/languages/registry.ts`) and tests. The `local/no-language-literals` lint rule enforces this for any BCP 47 / ISO 639 code.
- Language-specific behavior (detection, readings and forms, cloze and emphasis, finding a word in a sentence, text-to-speech locale, AI questions) goes through `LanguageSupport`. Shared code asks the lesson's language for it instead of checking the language code.
- Each language has its own folder under `src/languages/`, so adding a language means adding a folder.

## Collaboration

- I'm a hands-on collaborator, not just a requester. I can and often will change code and text myself, and that's always an option.
- Don't assume every change must go through you. For small edits (wording, copy, constants, config values, styling tweaks), tell me the file and line so I can make the change myself if I prefer.
- When I ask you to make a change, make it. Don't hold back or redirect me to do it myself.
- Ask before implementing a feature. Once I say to go ahead, do as much of it as you can without stopping.
- Say which parts are quick to do by hand and which are worth delegating (refactors, multi-file changes, tests).
- My edits and commits may be made by hand, or with an agent session on my machine (a commit then has a `Co-Authored-By: Claude` line). Treat both as mine.
- Treat my edits as intentional. Re-read files before editing, and don't revert my changes. If something looks wrong, tell me and let me decide.
- The same goes for a PR description, an issue or a comment on GitHub. Fetch its current text and read it before editing it.
  - Infer from my edits what I want, before adding your own, and follow it in what you add.
  - Change only the parts that need it. Never rewrite it whole from memory.
- Keep text and copy easy to edit, such as strings in one obvious place, so I can adjust wording without you.
- Keep Markdown paragraphs and list items short, one topic each, so I can read and edit them easily.
- I review every commit before it's pushed, and may amend it.
- Say what you checked and what you only inferred. Don't report something as working unless you ran it and saw it work; otherwise write "not checked" and why you think it works.
- When a feature won't reach the web demo, I decide what happens to it: a web alternative, an issue, or leaving it out.
- In a PR description, say what I did (testing, decisions, edits) as you understood it, apart from what you did. Conventions says what to call each of us.
