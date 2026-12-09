## Apple Music

Controls the Music app on a Mac. A small program, [apple-music-bridge](https://github.com/ubahmapk/apple-music-bridge), must be running on that Mac; this module talks to it over the network.

### Setup

1. Install and start apple-music-bridge on the Mac (a music note appears in its menu bar).
2. Add this Companion server's address to `allow` in the bridge's config file. A Companion running on the same Mac needs nothing.
3. In Companion, add an Apple Music connection and enter the Mac's address and the bridge port (8765 unless changed).

The connection status shows whether the bridge can be reached, whether Music is running, and whether macOS has allowed the bridge to control it.

### Actions

Play, Pause, Play or pause, Stop (unloads the track), Next track, Previous track.

### Feedback

Player is in a state: playing, paused or stopped.

### Variables

`state`, `track`, `artist`, `album`, `playlist`, `volume`, `duration`. They update when the bridge reports a change.

### Not yet

Choosing a playlist or song, volume, seeking, and time remaining.
