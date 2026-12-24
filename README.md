# ArrickGit.github.io

My personal site: <https://arrickgit.github.io/>. Run and jump through a small Singapore street where every building is a job or a project, or scroll past it and read the same things as a normal page.

Plain HTML, CSS and JavaScript with no build step. GitHub Pages serves the `main` branch as it is.

- `index.html`: all the text. Each building opens the `<article>` with the same id, so edit the words here only. The one-page summary (`#summary`) is a shorter copy at the bottom of this file, so update it too when you add a job or a project worth featuring. The roles I'm looking for are in the intro, `#roles`, the contact card and the summary.
- `town.js`: the street. Add a building by adding an entry to `PLACES` and an article with a matching id.
- `popup.js`: dialogs that fly out of the button that opened them
- `script.js`: the memory game and the three project demos
- `style.css`: styles
- `assets/`: fonts, screenshots and [GSAP](https://gsap.com) 3.13.0

After changing any `.js` file or `style.css`, raise the `?v=` number on all four links in `index.html`. Otherwise returning visitors get the new page with old scripts for up to ten minutes.

To preview it locally, run `python3 -m http.server` and open <http://localhost:8000>. Add `?at=rift-rush` (or any building's id) to start at that door.

The demos are ports of code in other repos, so update them together:

| Demo | Source |
| --- | --- |
| Song picker | `bot/recommend.py` in [discord-bot](https://github.com/ArrickGit/discord-bot) |
| Weapon reforge | `src/shared/ReforgeConfig.luau` in [Rift-Rush](https://github.com/ArrickGit/Rift-Rush) |
| Duplicate checker | `demo/observation_monitor.py` in [openclaw-agent-system](https://github.com/ArrickGit/openclaw-agent-system) |

Pompompurin is a Sanrio character, drawn here as fan art in `drawPurin` in `town.js`.
