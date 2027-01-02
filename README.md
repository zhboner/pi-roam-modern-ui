# Modern UI

English · [简体中文](README.zh-CN.md)

A UI plugin for [Pi Roam](https://github.com/earendil-works/pi). The rail lies on a soft tint, the conversation on paper
beside it, the message field floats over that, and you choose the colour, in light and dark.

![Modern UI in Clay, light](screenshots/clay-light.png)

## Install

```sh
pi-roam plugin install git:github.com/zhboner/pi-roam-modern-ui
```

Made for Pi Roam 1.12. To get a newer version later, run `pi-roam plugin update`.

## Colours

Pick one under **Preferences → Appearance → Accent colour**. Light and dark follow Roam's own **Theme** setting.

### Clay · 陶土

The default. Near-black on ivory, with clay only on what you can press.

| Light | Dark |
| --- | --- |
| ![Clay, light](screenshots/clay-light.png) | ![Clay, dark](screenshots/clay-dark.png) |

### Wheat field · 麦浪青野

Grass green and ripe wheat on linen.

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

![Preferences: the accent picker with eight swatches, three palettes and a hue slider, and the text size field below it](screenshots/accent.png)

## Text size

**Preferences → Appearance → Conversation text size** sets messages, answers and the message field from 10 to 20 px; headings,
code and the buttons around them follow. It starts at 15. On an iPhone the message field stays at 16 px or more, or Safari
would zoom the page in.

## Settings

Settings are grouped into cards, with icons in the accent colour.

![The Settings page in Clay, with its rows grouped into cards](screenshots/settings.png)

## On a phone

![Clay, Indigo and Mint forest at phone width](screenshots/phones.png)

## What it changes

- Conversations lie on paper from edge to edge. The rail beside them is set off by its tint alone.
- The tab bar shows the session's name. Your account and the Plugins status are at the rail's foot, on a phone too. Pages
  without the rail keep them at the top right.
- The composer is a rounded card. The model and thinking level look like buttons, and a ring shows how full the context is.
- Share is in the composer's footer, left of where the session works.
- Your messages are coloured bubbles with the time below them. Copy and Quote are buttons you can read.
- Once the agent has answered, its notes, thinking and tool calls fold into one line, which opens them again. Pictures,
  files and cards stay in sight, and so does all of a run that stopped or failed. Turn it off under **Preferences →
  Appearance → Fold finished work**.
- Long lines of code scroll sideways on a phone, with the copy button always in reach.
- In the rail each project has a fixed colour on its folder. Its name stays in sight while you scroll. Search is a round
  button beside New.
- Sessions that need you leave their project for a Needs attention group at the top of the rail: those that ask you
  something, then those that failed, then unread answers. One you open stays in its place there until you go on. Clear
  empties the group, with Undo for 8 seconds. A request it clears is not declined and stays in the Inbox.
- Sessions nothing happened in for a day move to an Inactive group, from every project. Unread, working, failed and pinned
  ones stay where they are. Inactive and Archive keep to the rail's foot, and rise from there as you open them, one at a time.
- The message field is one line until you press it or write, and again once you have sent or left it.
- On a phone the title, the tabs and the composer slide out as
  you scroll down a conversation, and come back as you scroll up or reach the end.
- Settings and the Plugins page open as a card over the page. On a phone they fill it, as in Roam.
- Archiving a session shows a note with Undo for 8 seconds.
- The rail slides, your message rises into place, and buttons answer a press. With reduced motion only fades stay.
- Text is set in Allo, code in Maple Mono and Chinese in MiSans. The fonts come with the plugin, and a browser loads only
  the parts a page needs. Letters Allo lacks show in Inter, and a few rare Chinese characters in the system's font.

## How it works

- `theme.module.css` gives Roam's design tokens new values. Whatever Roam builds on its tokens follows.
- `tab-bar.tsx`, `screen-title.tsx` and `composer-footer.tsx` replace three parts through Roam's component tokens.
- `scroll-keep.ts` keeps your place in the conversation as a side pane opens or closes, where Roam loses it.
- `fold-work-view.tsx` folds a finished turn from the foot of its answer, which it draws through Roam's component token.
  `fold-work.ts` picks the rows by Roam's row keys, so check it after a Roam update.
- `share-button.tsx` stands in for Roam's Share, whose button it presses.
- `palettes.module.css` holds the three palettes, and `accent.ts` works out the look of a hue. `text-size.ts` holds the text size.
- `misans.module.css` lists the slices of MiSans.
- `island.module.css` lays out the window and its parts. It finds them by `data-` attributes and Elanor class names,
  which Roam does not promise to keep. After a Roam update, check this file first: a selector that no longer matches
  leaves Roam's own look in that place.
- `surfaces.module.css` gives the dialogs and lists Roam's pages share one shape: search and the pickers, Files, Terminals,
  Changes and the Inbox. Fix a list or dialog that looks out of place there, not page by page.
- `third-party.module.css` fits other people's plugins to the theme, one block per plugin: Browser, Quote, and rcarmo's
  Office, Scheduler and icons. Check a plugin's block after you update it. Token names that plugins use but Roam does not
  have are mapped at the end of the tokens in `theme.module.css`.
- `npm run check:plugins` finds where the plugins of the Pi on this machine leave the theme: token names Roam does not
  have, colours and sizes written out, controls drawn by hand, and rules of `third-party.module.css` that no longer find
  their plugin. Run it after you install or update a plugin. It shows what is new since `npm run check:plugins -- --accept`;
  `-- --all` shows everything, and `-- <name>` checks one plugin, also one that is off. It changes no plugin.
- `markdown.module.css` sets rendered Markdown outside the conversation: files, documents, plugin texts and comments on
  changes. Its sizes and spacing follow [Minimal](https://github.com/kepano/obsidian-minimal) for Obsidian.
- `settings.module.css` styles the Settings pages and the person's own dialog. It finds its parts the same way, so check it
  after a Roam update too.
- `motion.module.css` holds the movement, and finds its parts the same way too.
- `archive-notice.tsx` adds the note with Undo to the rail. It knows an archive by the menu item's `data-coding-action`.
- `project-mark.tsx` draws the unread mark of a folded project, through Roam's registry for rail rows. It shows only where
  the Needs attention group can't, as for a guest who may not list the sessions.
- `composer-line.ts` says when the message field is open. Roam focuses it by itself on a desktop, so the focus alone opens it
  only on a phone.
- `transcript-dock.tsx` draws the area that holds the composer, and on a phone moves it out as the reader scrolls on. Its
  spacing is a copy of Roam's, so compare the two after a Roam update.
- `modal-page.tsx` shows Settings and the Plugins page as a dialog over the page, with the coding rail behind it.
- `inactive-rows.tsx` mounts the visible part of a long Inactive list and keeps focused rows in the page.
  `row-window.ts` calculates the range and spacer heights. Browser Find only sees mounted rows.
- `rail-view.tsx` draws the rail in place of Roam's view of it, with the Inactive group and the foot. `inactive.ts` says
  which sessions are inactive, and the server lists them through `rail-sessions.ts`. `rail-dock.tsx` opens one group at the foot at a
  time and moves its height. `rail-new.tsx` is a copy of Roam's
  New button, which Roam does not offer apart, so compare the two after a Roam update.
- `attention-rows.tsx` draws the Needs attention group and its Clear. `attention.ts` says which sessions need the person and
  in which order, `asks.ts` reads their Inbox, and `attention-marks.ts` holds the failures they saw and the requests they
  cleared. Roam keeps no time of a failure, so one that follows a retry without a new message doesn't come back.
- `list-motion.ts` slides the lines of the rail's list after any change, from where they were. It compares places and knows
  no part by name, so a new group or kind of row needs nothing of its own. Rows are followed across groups by their id, and
  rows that are gone stay in the page, inert, until they are out of sight. It also folds the projects.
- `tree-motion.ts` reveals folders in Files, which lists entries beside their folder by `aria-level`.
- `rail-slide.tsx` gives each pane its final width as the rail starts to slide, so lines break once.

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:browser  # Chrome / Chromium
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
