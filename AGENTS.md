# Modern UI

It was called Island, so its code still says `island`, and its stored names keep `pi-roam-theme-island`: settings are
kept under that name.

A UI plugin for Pi Roam. `README.md` says which file does what.

- Check with `npm run check` and `npm test`.
- Look at every visual change in a real Roam: light and dark, desktop and phone width, indigo and both palettes.

## Roam in an Amp orb

`amp orb services ensure` starts Roam with this plugin and a stand-in model that streams a fixed answer, and prints the
portal URL.

- Sign in a browser inside the orb with the link from `.agents/roam/sign-in`. For the person, use
  `.agents/roam/sign-in --portal`. A link opens once, within 10 minutes.
- Roll out an edit with
  `~/.local/share/roam-run/node_modules/.bin/pi-roam apply --dir ~/.local/share/roam-dev`, then reload the page.
- That Roam runs from a copy outside the repository, because Roam refuses a plugin folder that holds the running Roam.
  After a change of the Roam version, run `.agents/setup` and `amp orb service restart roam`.
