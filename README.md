# Island

A floating-island look for Pi Roam: a softly tinted window, light and dark, and an accent colour of your own.

- Light and dark follow Roam's own **Theme** setting.
- **Preferences → Appearance → Accent colour** picks the accent: eight swatches, any hue on the slider, or
  one of two palettes: **Mint forest** and **Wheat field**.

## Install

```sh
pi-roam plugin install <this folder>
```

Made for Pi Roam 1.12.

## Fonts

The interface is set in Allo, with Inter for the rarer Latin letters Allo lacks, and code in Maple Mono. Chinese is set in
MiSans. All of them come with the plugin; a few rare characters MiSans' web files lack show in the system's font.

## How it works

- `theme.module.css` gives Roam's design tokens new values. Whatever Roam builds on its tokens follows.
- `tab-bar.tsx`, `screen-title.tsx` and `composer-footer.tsx` replace three parts through Roam's component tokens.
- `island.module.css` lays out the window and its parts. It finds them by `data-` attributes and Elanor class names,
  which Roam does not promise to keep. After a Roam update, check this file first: a selector that no longer matches
  leaves Roam's own look in that place.

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
```

After an edit, `pi-roam apply` rolls it out.

## Licences

The bundled fonts, Allo, Inter and Maple Mono, are under the SIL Open Font License (`fonts/*-OFL.txt`).

This plugin uses the MiSans font by Xiaomi, under Xiaomi's own
[licence agreement](fonts/misans/MiSans-License.pdf), not the plugin's. It forbids adapting the font and passing it on by
itself. The files come unchanged from the npm package [misans](https://github.com/dsrkafuu/misans) 5.0.0, which cut them
into slices (`fonts/misans/npm-misans-LICENSE.txt`).
