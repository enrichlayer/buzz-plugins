# Enrich Layer theme

## What it does

Enrich Layer theme gives Buzz's Dark mode the Enrich Layer colors: charcoal surfaces, a sage accent, muted status
colors and a pink keyboard focus ring. Light mode keeps Buzz's own colors. Buzz has no theme API yet, so the plugin
inserts one stylesheet that sets Buzz's color variables while Dark mode is on.

It also colors code in messages written in TypeScript, JavaScript, Rust, shell, JSON or diff, lets you color the
icons of the sidebar's entries, gives the other Enrich Layer plugins' fields and cards square corners, and loads the
Inter font their pages use. It is off until you turn it on in Settings → Plugins.

## How to use it

Open the Enrich Layer theme page from the sidebar, or the Enrich Layer theme card in Settings → Plugins. Both show the
same controls:

1. Under Palette, choose Enrich Layer or Buzz default.
2. Under Theme colors, pick another color for the focus ring, success, warning or danger, or press Reset to go back
   to the default.
3. Under Sidebar entries, pick a color for an entry's icon. Entries that are not in the sidebar now stay listed, with
   a note, until you reset them.

With the Enrich Layer palette, Compatibility details counts the Buzz color variables the theme sets, lists the ones
it leaves to Buzz, and names any of its own colors that Buzz did not apply.

## Settings

- Palette: Enrich Layer (the default) uses the Enrich Layer colors in Dark mode; Buzz default changes nothing, so
  Buzz's own colors show in Light and Dark mode.
- Theme colors: the keyboard focus ring (pink, `#fa4b9a`), success (`#8fc9a3`), warning (`#d4b76a`) and danger
  (`#e88a8a`). A color you pick applies in Dark mode, with either palette.
- Sidebar entries: one icon color per entry, in Light and Dark mode, up to 64 entries. The default is Buzz's own.

## Access it asks for

The manifest asks for no network, files or other host access. The plugin uses these Buzz services (`inject` in
`src/index.ts`):

- `react`: to draw the Settings card, the page and highlighted code.
- `settingsCards`: to add the Enrich Layer theme card to Settings → Plugins.
- `pages`: to add the Enrich Layer theme page to the sidebar.
- `conversation`: to color code in messages.
- `navigation`: to open Settings → Plugins from the theme's controls.
- `relay`: listed, but the plugin does not use it.

## What it stores and shares

It keeps two values on this device until you change them: the palette under `enrichlayer.el-buzz-theme.accent.v1`,
and the theme and sidebar entry colors as one JSON value under `enrichlayer.el-buzz-theme.appearance.v1`. At start it
records its version under `enrichlayer.plugin-version:enrichlayer.el-buzz-theme`, which EL Hub reads.

It sends nothing. While it runs it adds its stylesheet and a few `data-el-*` attributes to Buzz's page. When it is
turned off or updated it removes them, and puts back any of those attributes that were there before it started.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types.
- `npm test -- el-buzz-theme` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- el-buzz-theme <dir>` writes this folder as a repository of its own, which builds the same
`plugin.js`.

The embedded Inter font is under the SIL Open Font License, in `Inter-OFL.txt`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and the optional `buzz-components` module, listed
in `src/standard.json`. Its copy of those shared styles is scoped to its own Settings controls
(`buzzComponentsRoot`), so it styles no other plugin's elements.
