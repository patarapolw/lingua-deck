# Architecture

## Layout

```
src/
  app/          Screens and navigation (Expo Router). Every file is a route.
  components/   Shared UI components
  constants/    Theme, and strings.ts for all user-facing text
  hooks/        Shared React hooks
  languages/    LanguageSupport, the registry, and one folder per language
eslint-rules/   The project's own ESLint rules
test/           Screen tests and fixtures
docs/           This documentation
```

Each folder is created by the change that first needs it. Planned folders:

| Folder           | Owns                                                                                                                                                                                                                  |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/languages/` | `LanguageSupport`, the registry, and one folder per language (`neutral/` for the unknown language `und`, `korean/`, `chinese/`, `english/`). Pleco XML import lives in `chinese/pleco/`, since Pleco is Chinese-only. |
| `src/parse/`     | Lesson and vocabulary parsing (YAML, Markdown frontmatter). No other module parses lesson syntax.                                                                                                                     |
| `src/study/`     | SRS scheduling and the study session. No other module schedules cards.                                                                                                                                                |
| `src/data/`      | Storage (`expo-sqlite`)                                                                                                                                                                                               |
| `src/lesson/`    | Rendering lessons for the reader                                                                                                                                                                                      |
| `src/sentences/` | The sentence pool and example sentences                                                                                                                                                                               |
| `src/ai/`        | AI chat and the blocks in its answers                                                                                                                                                                                 |
| `src/audio/`     | Recordings and text-to-speech                                                                                                                                                                                         |
| `src/backup/`    | Backup and restore, including the old app's backups                                                                                                                                                                   |
| `src/youtube/`   | YouTube embed helpers                                                                                                                                                                                                 |

## Languages

There is no default language. Shared code gets the language from the lesson or the user, and asks that language's `LanguageSupport` for anything language-specific.

When the language is unknown, it is `und`, BCP 47's "undetermined" language, optionally with a script, as in `und-Hani` for Han text that could be Chinese or Japanese.

Its `LanguageSupport` (in `neutral/`) does plain, language-free matching and has **no text-to-speech**, so unknown text is never read aloud in a guessed voice.

Adding a language means adding a folder under `src/languages/` and an entry in the registry. The lint rule in [development.md](development.md#lint-rule-no-language-codes-in-shared-code) keeps language codes out of everywhere else.

## Text

All user-facing text lives in `src/constants/strings.ts`, so wording can be changed in one place.
