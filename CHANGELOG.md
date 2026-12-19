# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

<!--
Add a line under [Unreleased] with each change a user would notice, in plain
words, under Added, Changed, Deprecated, Removed, Fixed or Security. When a
release is tagged, rename [Unreleased] to the version and date (YYYY-MM-DD), add
a new empty [Unreleased] above it, and add the link references at the bottom,
for example:
[Unreleased]: https://github.com/ubahmapk/companion-module-apple-music/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/ubahmapk/companion-module-apple-music/releases/tag/v0.2.0
-->

## [Unreleased]

## [0.4.0] - 2026-12-18

Needs apple-music-bridge 0.4.0 (it lists the `queue`, `fade`, `crossfade` and
`tracks` features). Update the bridge first.

### Added

- Commands pressed in quick succession now wait their turn in the bridge instead
  of failing "Busy". The button shows "Working…" until its command has run.
  Up to 5 can wait, and one that waits more than a minute is dropped.
- An **Urgent** checkbox on every action that sends a command to Music: it runs
  ahead of the waiting commands and cancels the one now running.
- A **Clear the queue** action and a `queue_waiting` variable.
- A **Crossfade** action (1 to 30 seconds) and a preset: to the next song, a song or
  a playlist. The volume goes down, the song switches while it is silent, and the
  volume comes back up. Pause and Clear cancel it, a press of Crossfade, Next or
  Previous while it runs is ignored, and the module waits for it up to its seconds
  plus 35 s.
- A **Fade out and stop** action (1 to 30 seconds) and a preset button for it: the
  volume goes down in a straight line, the song stops and unloads, and the volume
  goes back for the next song. Pause and Clear cancel it. A second press while it
  runs is ignored, and the module waits up to 60 seconds for it.
- New failure messages: "Queue full", "Already waiting" and "Waited too long".
- **Play song**, the **Song is playing** feedback and the **Crossfade** target have a searchable list of the
  songs on the Mac. A song picked there works on that Mac only; for a button that
  several Macs share, use the title and artist. It needs a newer bridge.
- **Refresh the song list**, to pick up songs added since the list was read.

## [0.3.1] - 2026-12-13

### Fixed

- The warning on the armed **Install the newest bridge** button now fits on the
  key without breaking words.

## [0.3.0] - 2026-12-13

The new actions need apple-music-bridge 0.3.0 on the Mac.

### Added

- Actions, feedbacks, variables and preset buttons for shuffle and repeat. They
  need a newer bridge.
- **Install the newest bridge (press twice)**, with a preset button, for Macs
  that allow it. If nobody is at the Mac it may need a visit afterwards. It
  needs a newer bridge.

### Changed

- **Previous track** plays the song before from its beginning, also when Music
  is paused. This needs a newer bridge.
- **Next track** and **Previous track** no longer start music after **Clear**,
  with a newer bridge.
- **Next track** plays the song it moves to, also when Music is paused. This
  needs a newer bridge; an older one leaves Music paused.
- The README names the **Import module package** button and says what has been
  tried so far.

## [0.2.0] - 2026-12-10

The first release. It talks to
[apple-music-bridge](https://github.com/ubahmapk/apple-music-bridge) on each Mac;
Mute and Clear need a bridge that lists those features (0.2.0 or newer).

### Added

- A connection to the Music app on a Mac through apple-music-bridge. Its status
  shows whether the bridge can be reached, whether Music is running, whether
  remote control is on, and whether macOS has allowed the bridge to control Music.
- Actions: play, pause, play or pause, next track, previous track, open Music,
  clear (stop and unload the track), set volume, volume up and down, mute, unmute
  and mute or unmute, and jump to a time in the song.
- Play a playlist by name, play one song by title and artist (or id), optionally
  stopping after it, and refresh the playlist list.
- A default playlist for each connection, so one button can mean a different
  playlist on each Mac. Actions play it and set it; the setting is a dropdown of
  that Mac's playlists.
- Feedbacks: player state, playlist playing (a dropdown of the Mac's playlists),
  default playlist playing, song playing, time left under N seconds, time played
  at least N seconds, muted, nothing loaded, remote control switched off, an
  action just failed, and an action is still running.
- Variables: `state`, `track`, `artist`, `album`, `playlist`, `volume`, `muted`,
  `default_playlist`, `duration`, `elapsed`, `remaining` (as m:ss, and in
  seconds), `control`, `last_result`, `last_error`, `failure_text`, `bridge_version`,
  `latest_bridge_version` and `bridge_update`.
- Presets: transport and volume buttons, Mute, a now-playing button, a countdown
  that turns red under 10 seconds, a default playlist button, and one button for
  every playlist on the Mac.
- A way to see when a Mac's bridge is out of date: the variables `bridge_version`,
  `latest_bridge_version` and `bridge_update`, the feedback "A newer bridge is
  available", and the action "Check for a newer bridge now". Once a day the module
  asks GitHub for the newest bridge release; a setting on each connection turns
  that off. It only tells you; it does not install anything.
- A failed action turns its button red for a few seconds with the reason in plain
  words. A slow action shows the button as blue "Working…", and pressing the same
  action again while it runs is ignored.

[Unreleased]: https://github.com/ubahmapk/companion-module-apple-music/compare/v0.4.0...HEAD
[0.4.0]: https://github.com/ubahmapk/companion-module-apple-music/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/ubahmapk/companion-module-apple-music/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/ubahmapk/companion-module-apple-music/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/ubahmapk/companion-module-apple-music/releases/tag/v0.2.0
