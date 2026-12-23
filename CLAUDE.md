# Home projects

Small static web pages documenting projects at Derek's houses. There's no build step, package manager, CI or test framework: plain HTML, CSS, JavaScript and JSON, served by GitHub Pages.

- Live site: https://derek-dorazio.github.io/home/ (Pages serves the root of `main`; the root `README.md` is the landing page).
- The repo is **public**. Don't add secrets, alarm or door codes, Wi-Fi passwords or account details. Ask before adding new security-sensitive details (camera coverage, lock locations).

## Layout

```
README.md                 landing page: table linking every project
<property>/<project>/     one self-contained static app per project
  index.html  data/  css/  js/  assets/  README.md  CLAUDE.md
```

`grafton/` is the Grafton house. Current projects:
- `grafton/electrical-directory/`: breaker panel, circuits, switches, outlets and floor plans. See its `CLAUDE.md`.

## Adding a project

1. Create `<property>/<project>/` with an `index.html` that works when served statically. Use relative paths only, because Pages serves the site under `/home/`.
2. Keep data in `data/*.json`, separate from markup.
3. Add a row to the table in the root `README.md`.
4. Add a short `README.md` (what it is, how to use it) and a `CLAUDE.md` if it has rules a session needs to follow.

## Working on it

- Preview locally from the repo root: `python3 -m http.server 8000`, then open `http://localhost:8000/<property>/<project>/`. Pages that `fetch()` JSON don't work from `file://`.
- Work is tracked in GitHub issues, labelled by project (e.g. `electrical-directory`). Reference the issue in commits and PRs (`Fixes #N`).
- In cloud sessions, work on a branch and open a PR. Merging to `main` publishes to Pages within a minute or two.
- Run the project's checks before committing (e.g. `python3 grafton/electrical-directory/tools/check.py`).
- Ignore `.DS_Store` (already in `.gitignore`).
