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
- `grafton/electrical-directory/`: breaker panel, circuits, switches, outlets and floor plans. Goal: show what loses power if you turn off breaker #N, and which breaker to flip for a device. See its `CLAUDE.md`.

## Adding a project

1. Create `<property>/<project>/` with an `index.html` that works when served statically. Use relative paths only, because Pages serves the site under `/home/`.
2. Keep data in `data/*.json`, separate from markup.
3. Add a row to the table in the root `README.md`.
4. Add a short `README.md` (what it is, how to use it) and a `CLAUDE.md` if it has rules a session needs to follow.

## Working on it

- Preview locally from the repo root: `python3 -m http.server 8000`, then open `http://localhost:8000/<property>/<project>/`. Pages that `fetch()` JSON don't work from `file://`.
- Work is tracked in GitHub issues, labelled by project (e.g. `electrical-directory`). Reference the issue in commits and PRs (`Fixes #N`).
- Run the project's checks before committing (e.g. `python3 grafton/electrical-directory/tools/check.py`). For anything visible, also test in a browser at desktop width and about 390px.
- Ignore `.DS_Store` (already in `.gitignore`).
- The site is published only on GitHub Pages. Standalone HTML exports are retired; don't bring them back.

## Pull requests

In cloud sessions, every change goes through a PR:

1. **Branch** from the latest `origin/main`. Don't continue on a branch whose PR has already merged.
2. **Scope:** similar tickets can share a PR.
3. **Describe** what changed visibly, what was tested and what wasn't.
4. **Review:** someone other than the author (a separate Claude session is fine) reviews each PR and tests it in a browser, not just from the description. For the electrical directory, compare every breaker's panel, the floor plan markers and the page text with `main`; only intended differences are acceptable. Post the verdict as a PR comment that names the reviewed commit, and file smaller problems as follow-up issues.
5. **Merge:** Claude squash-merges once the review approves the latest commit. New commits need another look first. Merging to `main` publishes to Pages within a minute or two, so check the live site afterwards.
