## Apple Music

Controls the Music app on a Mac. A small program, [apple-music-bridge](https://github.com/ubahmapk/apple-music-bridge), must be running on that Mac; this module talks to it over the network.

### Setup

1. Install and start apple-music-bridge on the Mac (a music note appears in its menu bar).
2. On the Mac, use the bridge's menu bar icon: **Network address…** to pick the Mac's own address (until you do, it listens on that Mac only), then **Change Companion address…** to add this Companion server's address. A Companion running on the same Mac needs neither.
3. In Companion, add an Apple Music connection and enter the Mac's **IP address** and the bridge port (8765 unless changed).

Use the Mac's IP address. The bridge refuses other host names unless they are listed under `hosts` in its config file.

The connection status shows whether the bridge can be reached, whether Music is running, whether remote control is switched on, and whether macOS has allowed the bridge to control Music.

### Actions

- Play, Pause, Play or pause, Clear (stops and unloads the track, so nothing is loaded until you choose something), Next track, Previous track, Open Music.
- Set volume, Volume up, Volume down.
- Play the default playlist, Set the default playlist. Each connection has an optional "Default playlist" setting (a playlist name or id on that Mac), so one button can mean a different playlist on each Mac. "Set the default playlist" saves a new choice into the connection; an empty name clears it. The setting is also the `default_playlist` variable, and the feedback "The default playlist is playing" turns a button green while it plays.
- Mute, Unmute, Mute or unmute. The bridge sets the volume to 0 and remembers the level, and Unmute puts that level back (30 if the bridge was restarted while muted). Music's own mute setting does not work, so "muted" here means the volume is 0. Needs a bridge that lists the `mute` feature.
- Jump to a time in the song.
- **Play playlist**: choose by name. Buttons that use a playlist name also work on another Mac that has a playlist with the same name. If two playlists share a name, nothing plays and the action reports why; rename one in Music.
- **Play song**: type the exact title (and the artist if the title is common). Only songs in this Mac's library can be found. If more than one song matches, or the search is too broad to be sure, nothing plays and the action reports why; give the artist, or use the song's id. Tick "Stop after this song" to play just that song.
- Refresh the playlist list (it is also read when the connection starts and when Music is opened).

A failed action shows an error in Companion and is also recorded in the `last_result` and `last_error` variables. The transport and volume presets also turn the button red for about 3 seconds and show the reason, such as "Nothing to play" when Music has no song loaded. The module reports that and does nothing else: it never chooses music for you. For your own buttons, add the feedback "An action just failed" and put `failure_text` in its button text. An action that is still running after about half a second shows the button as blue "Working…" (feedback "An action is still running"), and pressing Play, Pause, Play or pause, Next, Previous, Clear or Mute again while the same action is still running is ignored, so a second press cannot skip two songs.

### Feedbacks

Player is in a state; playlist is playing; song is playing; time left is under N seconds; time played is at least N seconds; remote control is switched off; an action just failed; an action is still running.

The time feedbacks can be used as triggers, for example to start the next playlist when a song is nearly over. They are accurate to about a second or two. They are not SMPTE timecode.

### Variables

`state`, `track`, `artist`, `album`, `playlist`, `volume`, `muted` (yes or no), `default_playlist`, `duration`, `elapsed`, `remaining` (as m:ss), `duration_seconds`, `elapsed_seconds`, `remaining_seconds`, `control`, `last_result`, `last_error`, `failure_text`.

### Presets

Transport and volume buttons, a now-playing button, a countdown that turns red under 10 seconds, and one button for every playlist on the Mac.
