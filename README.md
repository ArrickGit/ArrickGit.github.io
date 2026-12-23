# ArrickGit.github.io

My personal site: <https://arrickgit.github.io/>

Plain HTML, CSS and JavaScript with no build step. GitHub Pages serves the `main` branch as it is.

- `index.html`: all the content, plus the card artwork as inline SVG
- `style.css`: styles, with light and dark colours at the top
- `script.js`: the memory game and the three project demos
- `assets/`: fonts and screenshots

To preview it locally, run `python3 -m http.server` and open <http://localhost:8000>.

The demos are ports of code in other repos, so update them together:

| Demo | Source |
| --- | --- |
| Song score | `bot/recommend.py` in [discord-bot](https://github.com/ArrickGit/discord-bot) |
| Weapon reforge | `src/shared/ReforgeConfig.luau` in [Rift-Rush](https://github.com/ArrickGit/Rift-Rush) |
| Listing IDs | `demo/observation_monitor.py` in [openclaw-agent-system](https://github.com/ArrickGit/openclaw-agent-system) |
