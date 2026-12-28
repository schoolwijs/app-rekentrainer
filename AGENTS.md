# AGENTS.md

Instructions for AI coding agents (Claude, etc.) that work in `schoolwijs/app-rekentrainer`.

## The worked-out Hero App

This repository is one bundle, `rekentrainer`, with five variants. The first one is the Tafeltrainer, with the id `tafeltrainer`. The ids never change.

This repository is the worked-out Hero App, next to the template. It keeps its own repository: do not move it to `schoolwijs/apps`, where the other Hero Apps are. It is built on the hero template [`schoolwijs/template-app`](https://github.com/schoolwijs/template-app): it has the layout, the tools and the motor of the template. Makers read it to see how a finished app looks. The org profile of [`schoolwijs/.github`](https://github.com/schoolwijs/.github/blob/main/profile/README.md) says where to start.

`docs/ARCHITECTURE.html` of `schoolwijs/platform` shows how this repository, the template, the SDK and the server work together. Only the team can open it. Does this repository get another task or another way to release? Then also update that page. The section "Architecture page" in `AGENTS.md` of `platform` has the rules.

`app/index.html` has the four parts of the template. Part 3 (`EXERCISE`) is the Tafeltrainer and its variants. The rest is the motor.

`app/check/` is the teacher side (leerkrachtkant) "Oefen op papier": it prints sheets (verbeterbladen) and checks them with a photo. It has no part of the motor. Do you move something on the sheet, or change the code on it? Then raise `VERSION` in `sheet.js`, so the app refuses the old sheets. The app finds out by itself when a sheet has other exercises than it makes now.

When you change the app:

- Change only part 3 and the own CSS of block 2b. Part 4 and the block `TEMPLATE-COMPONENTS` come from the template. Update them with `tools/upgrade_motor.mjs`. A change that is good for every app goes to `template-app`, in a pull request there.
- Keep the look and the flow of the first Tafeltrainer: one calm card, a big sum, a keypad, the tables as tiles, and an explanation at once after a mistake. The upgrade to the template motor changed only the code under it. Do not change what a learner sees without the maker's word.
- Keep it an example of good work: clear Dutch texts, a good layout on each screen size, and a test for each change of behavior.
- Keep `sw-keys` in `app/index.html`, `app/schoolwijs.json` and the README the same. `tests/manifest.test.mjs` and `tools/check_app.mjs` check this.
- Keep the code of part 3 free of the engine. The tests load part 3 on its own.

## Checks

Run these before each commit. They need Node 22 or later, and Google Chrome for the second one.

- `node --test` runs the tests of part 3.
- `node tools/check_app.mjs app` runs `check.mjs` of Schoolwijs and plays every screen in Chrome. Do not put `check.mjs` in the repository.

Each push to `main` makes a release with `rekentrainer.zip`, with the shared workflow in `.github/workflows/schoolwijs.yml`. Schoolwijs trusts this repository, so a new version goes live at once.

## Language, style and commits

Follow `AGENTS.md` of [`schoolwijs/platform`](https://github.com/schoolwijs/platform) and of `schoolwijs/template-app`. Commits, pull requests and issues are in Dutch. The code is in English. The Dutch words and their names in the code are in `docs/glossary.md`. Work on a branch and open a pull request.
