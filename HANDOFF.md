# Handoff: companion-module-apple-music

For the next person, or coding agent, who picks this repository up. It records
what was decided and why, what must not change without asking, and what has not
been checked. The user guide is `companion/HELP.md`, the install steps are in
`README.md`, and the changelog rules are in `CLAUDE.md`. This file does not
repeat them.

Keep it current. When you change a decision below, change this file in the same
pull request.

## What this is

A Bitfocus Companion module (TypeScript) that controls Music on a Mac through
the `apple-music-bridge` program running on that Mac. About eight Macs are
controlled this way.

    Companion --HTTP + SSE--> bridge --osascript--> Music

Two repositories make one product. Change them together when the contract
changes:

| Repository                                         | Role                                                                             |
| -------------------------------------------------- | -------------------------------------------------------------------------------- |
| `ubahmapk/companion-module-apple-music` (this one) | the Companion module                                                             |
| `ubahmapk/apple-music-bridge`                      | the program on each Mac; its `HANDOFF.md` and `docs/API.md` hold the bridge side |

Both are MIT licensed. The module is released at 0.2.0 and the bridge at 0.2.1 (2026-12-10/11).

## Decisions, and why

| Decision                                                                                                                 | Reason                                                                                                                                                                                                                                                               | Revisit when                                       |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Delivered as an `.tgz` that the user imports into Companion                                                              | The owner decided: import the file for now                                                                                                                                                                                                                           | The module is submitted to Companion's module list |
| `@companion-module/base` is pinned exactly at 2.1.3                                                                      | Companion 5.0.2 accepts base 2.0 to 2.1 only. 2.2.x would stop it loading.                                                                                                                                                                                           | The Companions in use are all newer                |
| The module talks to the bridge over HTTP and SSE, and does not use the Bitfocus Listener agent                           | Listener sends commands one way, so no state could come back. The original design used it and was dropped.                                                                                                                                                           | Never                                              |
| Mute is the bridge's volume-0 mute, not a Music property                                                                 | Music's own mute does not work. The Mute action needs a bridge that lists the `mute` feature.                                                                                                                                                                        | Never                                              |
| The module asks GitHub once a day for the newest bridge release and shows "update available"; it never installs anything | The owner wanted Companion to show which Macs are behind. This is the module's only call outside the configured Macs; it sends no names or settings, and a tick-box in the settings turns it off. Installing is the bridge's own job (`apple-music-bridge` HANDOFF). | The owner asks                                     |
| Every action and feedback has a `description`, and every option has a `tooltip`                                          | Companion shows them as hover text, and the owner wanted users to need no outside help                                                                                                                                                                               | Never                                              |
| `HELP.md` names every action and feedback by its displayed name, and every variable by its id                            | The owner left the choice to us. The test in `src/help.test.ts` enforces it.                                                                                                                                                                                         | Never                                              |
| No screenshots in the docs, and no Apple licence wording                                                                 | The owner decided. The projects are MIT.                                                                                                                                                                                                                             | The owner asks                                     |
| Tests use a fake bridge on `127.0.0.1`, never a real bridge or Music                                                     | They must run on any machine                                                                                                                                                                                                                                         | Never                                              |

## Do not change without asking

- **Action, feedback, option and variable ids.** Users save them in their
  Companion buttons. Renaming or removing one breaks saved buttons unless an
  upgrade script in `src/upgrades.ts` converts it. That array is empty today.
  Once an upgrade script is released it can never be removed.
- **The base pin** (above), and the exact-version style for it.
- **Yarn's safety settings** in `.yarnrc.yml`: `enableScripts: false` and
  `npmMinimalAgeGate: 3d`, which refuses any package published in the last three
  days. Do not turn either off, and do not bypass the age gate to take a newer
  package. Wait for the age to pass instead.
- **Commit signing.** Signing is on. If the signing agent is locked, stop and
  tell the owner. Do not turn signing off or work around it.
- **Never commit, push or merge unasked.** Work on a branch, open a pull request,
  and wait for the owner to say merge. Never push to `main`; never force-push.
  Pull requests are merged with a merge commit.
- **The `manifest.json` version** stays `0.0.0`. The version lives in
  `package.json`.

## Contract with the bridge

- Which actions and feedbacks appear depends on the bridge's `/v1/info`
  `features` (`play_track_once`, `clear`, `mute`). `src/text.test.ts` checks the
  text with and without those optional features, so a new feature needs a case
  there. An older bridge must keep working.
- The module turns the bridge's error codes (`not_confirmed`, `not_found`,
  `not_running`, `permission_denied`, `timeout`, `busy`, `canceled`,
  `control_disabled`, `bad_args`, `bad_command`, `script_error`, and
  `address_not_allowed`) into status and button texts in `src/failure.ts`. The
  troubleshooting table in `companion/HELP.md` quotes those texts, so change
  both together.
- Buttons show "working" only after 400 ms, and a second press of a guarded
  action (Play, Pause, Toggle, Next, Previous, Clear, Mute) is ignored while the
  first runs (`src/inflight.ts`). Next must never skip two songs.
- The bridge polls Music every 2 s while playing and every 5 s otherwise, and
  the owner said that must not change. The module does not poll the bridge; it
  listens to the SSE stream. Its own one-second timer only refreshes the
  position variables on screen.

## How "done" is judged

    yarn lint
    yarn build
    yarn test

Say which you ran. CI runs the lint and build steps, the tests (the "Test" job in
`.github/workflows/node.yaml`), and the shared "Check module" and "Package module"
checks on pull requests. `src/text.test.ts` and `src/help.test.ts` fail when a new action,
feedback, option or variable lacks text or is missing from `HELP.md`; fix the
text, do not loosen the test. The code needs Node 26.5 and Yarn 4.

Changelog: every change a user would notice gets a line under `[Unreleased]` in
the same pull request (`CLAUDE.md`).

Dependencies: the dev tools were brought up to date in the last pass.
`typescript` stays on ~6.0.3 (7.x is a major jump). `typescript-eslint` and
`vite` were waiting on the three-day age gate. `npm audit` still lists advisories
(tar, glob, minimatch) that sit inside build tooling and wait on a new release of
`@companion-module/tools`.

## Not verified

Say so in your own reports if you still have not checked these.

- **Pressing the module's buttons in Companion.** On 2026-12-11 the 0.2.0 package,
  downloaded from the release, imported on Companion 5.0.2 (Docker) through the
  **Import module package** button, a connection went green, and the variables
  showed live state from the real bridge. Every bridge command (play, pause,
  toggle, seek, next, previous, volume, mute, unmute, a bad command and a bad
  argument) was checked over HTTP from inside the container. Actions and
  feedbacks pressed from Companion buttons were not run. From Docker the bridge
  needs `hosts = ['host.docker.internal']`, and the connection's address is that
  name.
- **A physical network.** Companion and the bridge on different computers.
- **The released package.** `release.yaml` ran on the `v0.2.0` release on
  2026-12-11 and attached `apple-music-0.2.0.tgz`, and that file was the one
  imported above.

## Open items, none started

- Bump `typescript-eslint` and `vite` once the age gate allows.
- A later phase: Companion asking a bridge to update remotely. The bridge already
  updates itself from its own menu (0.2.1 did so for real); the module needs
  nothing for that.
