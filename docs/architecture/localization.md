# Localization

English is the only shipped language; the i18next setup stays ready for more. Resources live in `src/Views/Translations/Locales/en/<namespace>.json`; a new locale is a directory mirroring `en/`, exported from `Locales/index.ts`.

| Namespace    | Content                                                  |
| ------------ | -------------------------------------------------------- |
| `app`        | Application shell, About (default namespace)             |
| `common`     | Shared strings: generic actions, plural references       |
| `startup`    | Startup gate states                                      |
| `error`      | Global error boundary                                    |
| `settings`   | Settings: appearance, AI providers and models            |
| `home`       | Home screen: search, recents, projects                   |
| `project`    | Project screen and project settings                      |
| `editor`     | Editor: toolbar, panels, inspector, export, chat, layers |
| `onboarding` | Welcome tour                                             |

## Rules

- `defaultNS` is `app`; every other namespace is prefixed (`t("settings:title")`). Nest keys by sub-surface (`settings:theme.options.system`).
- Use `{{variable}}` interpolation; never build sentences by concatenation.
- Plurals use i18next suffixes (`_one`/`_other`) and always get `count`; never format numbers into strings yourself.
- Dates and times go through `DateTimeFormatter` (`formatDate`, `formatTime`, `formatDateTime`) and into interpolation.
- Never hard-code "Ctrl"/"⌘": use `ShortcutFormatter`.
- Domain, provider and native code return stable codes and data, never user-facing sentences; the UI maps codes to strings (`DocumentStoreError.kind`, `SvgExportError.code`, `ProviderProfileSaveError.field`). Raw provider/OS detail stays in redacted diagnostics.
- User-created names (projects, files, layers, parameters, provider profiles, model ids) are data and never translated. Chat tool labels come from the stable tool name (`editor:chat.tools.<name>`) plus object names.
- Spelling and terms are American English (color, gray, canceled, behavior).

## Missing keys

- Dev and test builds render a missing key as `namespace:key` and log `[nosvg:i18n] missing translation key …` (`saveMissing` on, because i18next only calls `missingKeyHandler` in that mode). Production keeps `saveMissing` off.
- `tests/Support/MissingTranslationGuard.ts` fails any test that renders a key the English resources lack, so every component test is also localization coverage; `pnpm check:i18n` runs `tests/Views/Translations`.

## Terms

| Term          | Meaning                                                  |
| ------------- | -------------------------------------------------------- |
| Project       | One `.nosvg` file with Packs and Frames                  |
| Pack          | An isolated set of frames inside a project               |
| Frame         | One artboard and its layer tree                          |
| Layer         | A semantic, meaning-bearing object (not a primitive)     |
| Group         | A semantic group of layers                               |
| Sorting layer | A named draw slot that sets paint order                  |
| Inspector     | The properties panel                                     |
| Provider      | An AI provider profile                                   |
| Asset         | The exported SVG or PNG                                  |
| Project file  | A picture or document kept in the project's file library |
| Attachment    | A picture sent with a chat message                       |
