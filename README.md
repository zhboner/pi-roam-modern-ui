# Island

English · [简体中文](README.zh-CN.md)

A UI plugin for [Pi Roam](https://github.com/earendil-works/pi). The window gets a soft tint, the content floats on it as a
rounded sheet, and you choose the colour, in light and dark.

![Island in Wheat field, light](screenshots/wheat-light.png)

## Install

```sh
pi-roam plugin install git:github.com/zhboner/pi-roam-modern-ui
```

Made for Pi Roam 1.12. To get a newer version later, run `pi-roam plugin update`.

## Colours

Pick one under **Preferences → Appearance → Accent colour**. Light and dark follow Roam's own **Theme** setting.

### Wheat field · 麦浪青野

The default. Grass green and ripe wheat on linen.

| Light | Dark |
| --- | --- |
| ![Wheat field, light](screenshots/wheat-light.png) | ![Wheat field, dark](screenshots/wheat-dark.png) |

### Indigo · 靛紫

One of eight plain swatches. The other seven, and any hue on the slider, tint the window the same way.

| Light | Dark |
| --- | --- |
| ![Indigo, light](screenshots/indigo-light.png) | ![Indigo, dark](screenshots/indigo-dark.png) |

### Mint forest · 薄荷森林

Deep green and mint on cream.

| Light | Dark |
| --- | --- |
| ![Mint forest, light](screenshots/mint-light.png) | ![Mint forest, dark](screenshots/mint-dark.png) |

### Your own

![Preferences: the accent picker with eight swatches, two palettes and a hue slider, and the text size field below it](screenshots/accent.png)

## Text size

**Preferences → Appearance → Conversation text size** sets messages, answers and the message field from 10 to 20 px; headings,
code and the buttons around them follow. It starts at 14. On an iPhone the message field stays at 16 px or more, or Safari
would zoom the page in.

## Settings

Settings are grouped into cards, with icons in the accent colour.

![The Settings page in indigo, with its rows grouped into cards](screenshots/settings.png)

## On a phone

![Indigo, Mint forest and Wheat field at phone width](screenshots/phones.png)

## What it changes

- The tab bar shows the session's name, and the account is a round picture at every width.
- The composer is a rounded card. The model and thinking level look like buttons, and a ring shows how full the context is.
- Your messages are coloured bubbles with the time below them. Copy and Quote are buttons you can read.
- Long lines of code scroll sideways on a phone, with the copy button always in reach.
- In the rail each project is a card, with a fixed colour on its folder. Its name stays in sight while you scroll, and a
  folded project shows a mark when one of its sessions is unread. Search is a round button beside New.
- On a phone the composer moves out as you scroll down a conversation. It comes back as you scroll up or reach the end.
- Settings and the Plugins page open as a card over the page. On a phone they fill it, as in Roam.
- Archiving a session shows a note with Undo for 8 seconds.
- The rail slides, your message rises into place, and buttons answer a press. With reduced motion only fades stay.
- Text is set in Allo, code in Maple Mono and Chinese in MiSans. The fonts come with the plugin, and a browser loads only
  the parts a page needs. Letters Allo lacks show in Inter, and a few rare Chinese characters in the system's font.

## How it works

- `theme.module.css` gives Roam's design tokens new values. Whatever Roam builds on its tokens follows.
- `tab-bar.tsx`, `screen-title.tsx` and `composer-footer.tsx` replace three parts through Roam's component tokens.
- `palettes.module.css` holds the two palettes, and `accent.ts` works out the look of a hue. `text-size.ts` holds the text size.
- `misans.module.css` lists the slices of MiSans.
- `island.module.css` lays out the window and its parts. It finds them by `data-` attributes and Elanor class names,
  which Roam does not promise to keep. After a Roam update, check this file first: a selector that no longer matches
  leaves Roam's own look in that place.
- `surfaces.module.css` gives the dialogs and lists Roam's pages share one shape: search and the pickers, Files, Terminals,
  Changes and the Inbox. Fix a list or dialog that looks out of place there, not page by page.
- `markdown.module.css` sets rendered Markdown outside the conversation: files, documents, plugin texts and comments on
  changes. Its sizes and spacing follow [Minimal](https://github.com/kepano/obsidian-minimal) for Obsidian.
- `settings.module.css` styles the Settings pages and the person's own dialog. It finds its parts the same way, so check it
  after a Roam update too.
- `motion.module.css` holds the movement, and finds its parts the same way too.
- `archive-notice.tsx` adds the note with Undo to the rail. It knows an archive by the menu item's `data-coding-action`.
- `project-mark.tsx` draws the unread mark of a folded project, through Roam's registry for rail rows.
- `transcript-dock.tsx` draws the area that holds the composer, and on a phone moves it out as the reader scrolls on. Its
  spacing is a copy of Roam's, so compare the two after a Roam update.
- `modal-page.tsx` shows Settings and the Plugins page as a dialog over the page, with the coding rail behind it.
- `rail-slide.tsx` gives each pane its final width as the rail starts to slide, so lines break once.

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
```

To try your own copy, install its folder with `pi-roam plugin install <folder>`. After an edit, `pi-roam apply` rolls it
out.

## Licences

The plugin's own code is under the [MIT licence](LICENSE). The fonts in `fonts/` are not: each keeps its own licence.

Allo, Inter and Maple Mono are under the SIL Open Font License (`fonts/*-OFL.txt`).

The sizes and spacing in `markdown.module.css` come from [Minimal](https://github.com/kepano/obsidian-minimal) by Steph
Ango, under the MIT licence (`licences/obsidian-minimal.txt`).

This plugin uses the MiSans font by Xiaomi, under Xiaomi's own
[licence agreement](fonts/misans/MiSans-License.pdf), not the plugin's. It forbids adapting the font and passing it on by
itself. The files come unchanged from the npm package [misans](https://github.com/dsrkafuu/misans) 5.0.0, which cut them
into slices (`fonts/misans/npm-misans-LICENSE.txt`).
