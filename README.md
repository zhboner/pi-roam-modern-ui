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

The interface is set in Allo, with Inter for the rarer Latin letters Allo lacks, and code in Maple Mono. These come with
the plugin. Chinese shows in [MiSans](https://hyperos.mi.com/font) where that font is installed on the device
you read on, and in the system's Chinese font elsewhere. MiSans has its own licence, so it is not in this repository.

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
