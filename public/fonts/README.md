# Bundled typefaces

The faces NoSVG ships. The browser preview registers them through
`BundledFontFaces`, and `BundledFontBytes` hands the same files to `resvg` for
PNG export, so the canvas and the export resolve identical outlines.

Every family is under the **SIL Open Font License 1.1**, whose full text is in
`licenses/`, one file per family, as required for redistribution.

| Family           | Category | Weights  | Upstream                                                                                                |
| ---------------- | -------- | -------- | ------------------------------------------------------------------------------------------------------- |
| Inter            | sans     | 400, 700 | `google/fonts` → `ofl/inter`                                                                            |
| Open Sans        | sans     | 400, 700 | `google/fonts` → `ofl/opensans`                                                                         |
| Roboto           | sans     | 400, 700 | `google/fonts` → `ofl/roboto`                                                                           |
| Lato             | sans     | 400, 700 | `google/fonts` → `ofl/lato`                                                                             |
| Montserrat       | sans     | 400, 700 | `google/fonts` → `ofl/montserrat`                                                                       |
| Manrope          | sans     | 400, 700 | `google/fonts` → `ofl/manrope`                                                                          |
| Rubik            | sans     | 400, 700 | `google/fonts` → `ofl/rubik`                                                                            |
| Nunito           | sans     | 400, 700 | `google/fonts` → `ofl/nunito`                                                                           |
| Arimo            | sans     | 400, 700 | `google/fonts` → `ofl/arimo` (metric-compatible with Arial)                                             |
| Carlito          | sans     | 400, 700 | `google/fonts` → `ofl/carlito` (metric-compatible with Calibri; ships unsubsetted — Reserved Font Name) |
| Playfair Display | serif    | 400, 700 | `google/fonts` → `ofl/playfairdisplay`                                                                  |
| PT Serif         | serif    | 400, 700 | `google/fonts` → `ofl/ptserif`                                                                          |
| Lora             | serif    | 400, 700 | `google/fonts` → `ofl/lora`                                                                             |
| Tinos            | serif    | 400, 700 | `google/fonts` → `ofl/tinos` (metric-compatible with Times New Roman)                                   |
| Oswald           | display  | 400, 700 | `google/fonts` → `ofl/oswald`                                                                           |
| Exo 2            | display  | 400, 700 | `google/fonts` → `ofl/exo2`                                                                             |
| Comfortaa        | display  | 400, 700 | `google/fonts` → `ofl/comfortaa`                                                                        |
| JetBrains Mono   | mono     | 400, 700 | `google/fonts` → `ofl/jetbrainsmono`                                                                    |
| Source Code Pro  | mono     | 400, 700 | `google/fonts` → `ofl/sourcecodepro`                                                                    |
| Cousine          | mono     | 400, 700 | `google/fonts` → `ofl/cousine` (metric-compatible with Courier New)                                     |
| Caveat           | script   | 400, 700 | `google/fonts` → `ofl/caveat`                                                                           |
| Marck Script     | script   | 400      | `google/fonts` → `ofl/marckscript`                                                                      |

## How these files were produced

Upstream ships most of these as variable fonts. `resvg` renders the default
instance of a variable font, so a `font-weight: 700` request against one would
export at the wrong weight — the files here are therefore **static instances**,
two per family:

1. download the upstream `.ttf` from `https://raw.githubusercontent.com/google/fonts/main/ofl/<family>/`;
2. pin `wght` to 400 and to 700 with `fontTools.varLib.instancer.instantiateVariableFont`
   (PT Serif already ships static Regular and Bold, so it is only subset);
3. subset to Latin + Cyrillic + typographic punctuation with `fontTools.subset`,
   which is what keeps eighteen families inside about 3 MB;
4. rewrite the name table so each file declares one unambiguous face
   (`family` = the plain family name, `subfamily` = Regular or Bold) and set
   `OS/2.usWeightClass`, `OS/2.fsSelection` and `head.macStyle` to match.

Step 4 matters: an instanced variable font keeps the upstream family name of
its lightest instance ("Montserrat Thin", "Rubik Light"), and `fontdb` matches
on family name, so without the rewrite `font-family: Montserrat` resolves to
nothing at export time.

## Adding a family

Drop its `.ttf` files here (Regular is required, Bold optional), its licence in `licenses/`, and add one entry
to `TEXT_FONTS` in `src/Domain/Text/Config/TextFonts.ts`. The picker, the
`@font-face` registration, the bytes sent to the renderer and the agent's
instructions all read that array. Pick a face that covers Cyrillic as well as
Latin, and check `tests/Domain/Text/BundledFonts.test.ts` still passes.
