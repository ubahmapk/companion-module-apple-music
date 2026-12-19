## Apple Music

Controls the Music app on a Mac, and shows what it is playing. A small program,
[Apple Music Bridge](https://github.com/ubahmapk/apple-music-bridge), runs on
each Mac. This module talks to it over the network, so one Companion can control
several Macs, each with its own connection.

### Quick start

1. **On the Mac:** install Apple Music Bridge and open it. A music note appears in the
   menu bar. The install steps are in its
   [README](https://github.com/ubahmapk/apple-music-bridge#readme).
2. **On the Mac:** in the bridge's menu, choose **Network address…** and pick the
   Mac's address. Then choose **Change Companion address…** and enter the address
   of the computer that runs Companion.
3. **In Companion:** add a connection from **Apple Music**. Enter the Mac's IP address
   and the port (8765 unless you changed it). **Copy bridge address** in the
   bridge's menu copies both.
4. The connection's status should turn green. Open the **Presets** tab and drag
   buttons onto a page.

If Companion runs on the same Mac as the bridge, step 2 is not needed. Use
`127.0.0.1` in the connection.

### Connection settings

- **Mac address (IP address)**: the address of the Mac that runs the bridge. Use
  the IP address. The bridge refuses other names unless they are listed under
  `hosts` in its settings file.
- **Bridge port**: 8765 unless changed.
- **Default playlist (optional)**: a playlist on that Mac. See "Default playlist".
- **Check for a newer bridge**: ticked by default. Once a day the module asks
  GitHub (`api.github.com`) for the newest bridge release, so a button can show
  when a Mac is behind. See "Knowing when the bridge is out of date". Untick it to
  stop the checks.

The status shows whether the bridge can be reached, whether Music is running,
whether remote control is switched on, and whether macOS has allowed the bridge
to control Music.

### Examples

**One button, a different playlist on each Mac.** Give each connection its own
Default playlist, then put the preset "Play the default playlist" on a button. The
same button on every page plays the right thing for that Mac.

**A now playing button.** Use the "Now playing" preset. Its text is the variables
`$(music:track)` and `$(music:artist)`. Replace `music` with your connection's
name.

**A countdown.** The "Time left" preset shows `$(music:remaining)` and turns red
under 10 seconds. Change the number in its feedback "Time left is under (seconds)".

**Start the next playlist when a song is nearly over.** Create a trigger. Set the
condition to the feedback "Time left is under (seconds)" and the action to "Play
playlist". The timing is accurate to about a second or two.

### Actions

| Action                                           | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Play                                             | Starts or resumes playback.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Pause                                            | Pauses playback.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Play or pause                                    | Pauses if playing and plays if paused.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Next track                                       | Moves to the next song and plays it, also when Music is paused. An older bridge leaves a paused Music paused. After Clear it starts nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Previous track                                   | Plays the song before from its beginning, also when Music is paused. An older bridge may only restart the current song. After Clear it starts nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Open Music                                       | Opens the Music app if it is closed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Clear                                            | Stops and unloads the track, so nothing is loaded until you choose something. Needs a bridge that lists the `clear` feature.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Fade out and stop                                | Lowers the volume in a straight line to 0 over 1 to 30 seconds, stops and unloads the song, then puts the volume back for the next one. Only while a song is playing. Pause and Clear cancel it. It never raises the volume of a song that is playing: if a fade is cancelled and a song starts, the volume stays where it was; set it with Set volume. The button shows Working for the whole fade, and a second press is ignored. While it runs, the song information on other buttons may stand still. Needs a bridge that lists the `fade` feature.                                                                                                                                                                                                                                                                                         |
| Crossfade to the next song, a song or a playlist | Lowers the volume, switches while it is silent, then raises it again to the level it had. Music plays one song at a time, so the songs never overlap. Choose the next song, a song (an id is the safest, a title and artist are searched and the search can fail while commands are running) or a playlist. Only while a song is playing. Pause and Clear cancel it, and the volume goes back silently. If the switch fails, the old song stays silent at volume 0 and Unmute brings the sound back, because the module never raises the volume of a song that is playing by itself. While it runs, the song information stands still on the old song, up to the seconds you chose plus 25 s, the switch is silent for a few seconds, and a press of Crossfade, Next or Previous is ignored. Needs a bridge that lists the `crossfade` feature. |
| Shuffle                                          | Turns shuffle on or off, or switches it. A setting of all of Music. Needs a bridge that lists the `shuffle` feature.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Shuffle by                                       | Shuffle songs, albums or groupings. Does not turn shuffle on.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Repeat                                           | Repeat off, one song or all. A setting of all of Music. Needs a bridge that lists the `repeat` feature.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Set volume                                       | Sets Music's own volume (0 to 100), not the Mac's system volume.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Volume up                                        | Raises the volume by a step.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Volume down                                      | Lowers the volume by a step.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Mute                                             | Sets the volume to 0 and remembers the level.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Unmute                                           | Puts the remembered level back (30 if the bridge restarted while muted).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Mute or unmute                                   | Mutes if audible and unmutes if at 0. Music's own mute setting does not work, so "muted" here means the volume is 0. Mute needs a bridge that lists the `mute` feature.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Jump to a time in the song                       | Moves to a number of seconds from the start.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Play playlist                                    | Plays a playlist, chosen by name. Buttons that use a name also work on another Mac that has a playlist of the same name. If two playlists share a name, nothing plays and the action says why; rename one in Music.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Play song                                        | Plays one song. Pick it from **Song from this Mac**, or type the exact title, and the artist if the title is common. A picked song works on that Mac only, so for a button that several Macs share, choose None and type the title and artist. Only songs in that Mac's library can be found. If more than one song matches, nothing plays and the action says why. Tick "Stop after this song" to play just that song.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Play the default playlist                        | Plays the playlist set for this connection. If none is set, it fails with "No default".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Set the default playlist                         | Saves a new default playlist in this connection. Empty clears it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Refresh the playlist list                        | Reads the Mac's playlists again. This also happens when the connection starts and when Music is opened.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Refresh the song list                            | Reads the Mac's library again, so songs added since show in the song lists.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Clear the queue                                  | Drops every command waiting in the bridge. The one running now finishes. Needs a bridge that lists the `queue` feature.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Check for a newer bridge now                     | Asks GitHub right away whether a newer bridge has been released. Works even when the daily check is switched off.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

#### Default playlist

Each connection has an optional **Default playlist** setting: a playlist name or
id on that Mac. It is also the variable `default_playlist`. The feedback "The
default playlist is playing" turns a button green while it plays.

#### When an action fails

A failed action shows an error in Companion and is recorded in the variables
`last_result` and `last_error`. The presets also turn the button red for about 3
seconds and show the reason, for example "Nothing to play". The module reports
the problem and does nothing else. It never chooses music for you.

For your own buttons, add the feedback "An action just failed" and put
`$(music:failure_text)` in its button text. An action that is still running after
about half a second shows the button as blue "Working…" (feedback "An action is
still running"). Pressing Play, Pause, Play or pause, Next, Previous, Clear or
Mute again while the same action is still running is ignored, so a second press
cannot skip two songs.

#### Commands pressed in quick succession

The bridge runs commands one at a time. If you press a button while another
command is still running, the bridge puts it in a queue (up to 5 commands) and
runs it when its turn comes. The button shows "Working…" until it has run. A
command that waits more than a minute is dropped, so an old press never fires
late. If the queue is full the action fails with "Queue full", and pressing the
same thing twice in a row, while the first is still waiting, fails with
"Already waiting". Pressing Next or Previous twice is two actions, so both run.
The variable `queue_waiting` shows how many are waiting, and the action **Clear
the queue** drops them.

Every action that sends a command to Music has an **Urgent** checkbox, off by
default. An urgent command skips the queue, cancels the command now running
(which then shows as cancelled) and runs at once. It leaves the commands already
waiting alone. Pause and Clear are always urgent and also empty the queue. Urgent
and the queue need a bridge that lists the `queue` feature; with an older bridge
the options say to update it.

### Feedbacks

| Feedback                                  | True when                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Player is in a state                      | Music is playing, paused or stopped, as chosen.                                                                     |
| Playlist is playing                       | The chosen playlist is the one playing.                                                                             |
| Song is playing                           | The song with that title (and artist) or id is playing.                                                             |
| Time left is under (seconds)              | Fewer than that many seconds are left in the song.                                                                  |
| Time played is at least (seconds)         | The song has played for at least that many seconds.                                                                 |
| The default playlist is playing           | The connection's default playlist is playing.                                                                       |
| Shuffle is on                             | Shuffle is on in Music.                                                                                             |
| Shuffle is by                             | Music is set to shuffle songs, albums or groupings, as chosen.                                                      |
| Repeat is set to                          | Repeat is off, one or all, as chosen.                                                                               |
| Muted                                     | The volume is 0.                                                                                                    |
| Remote control is switched off on the Mac | The bridge is refusing commands.                                                                                    |
| Nothing is loaded in Music                | No song is loaded, or the Mac cannot be reached. The presets use it to label buttons that would otherwise be blank. |
| An action is still running                | An action has run for more than a moment.                                                                           |
| An action just failed                     | An action failed in the last few seconds.                                                                           |
| A newer bridge is available               | A newer bridge has been released than the one on that Mac.                                                          |

The time feedbacks can be used as triggers. They are not SMPTE timecode.

### Variables

Use them in button text as `$(connection name:variable)`.

| Variable                                                   | Value                                                               |
| ---------------------------------------------------------- | ------------------------------------------------------------------- |
| `state`                                                    | playing, paused, stopped or unknown                                 |
| `track`, `artist`, `album`                                 | The song now playing                                                |
| `playlist`                                                 | The playlist now playing                                            |
| `volume`                                                   | Music's volume, 0 to 100                                            |
| `muted`                                                    | yes, no or unknown                                                  |
| `shuffle`                                                  | on, off or unknown                                                  |
| `shuffle_mode`                                             | songs, albums, groupings or unknown                                 |
| `repeat`                                                   | off, one, all or unknown                                            |
| `default_playlist`                                         | This connection's default playlist, blank if none                   |
| `duration`, `elapsed`, `remaining`                         | Song length, time played, time left, as m:ss                        |
| `duration_seconds`, `elapsed_seconds`, `remaining_seconds` | The same in seconds                                                 |
| `control`                                                  | on or off: whether the bridge accepts commands                      |
| `last_result`                                              | ok, or the failure code of the last action                          |
| `last_error`                                               | The message for the last failed action                              |
| `failure_text`                                             | Short text while a button's action has just failed, blank otherwise |
| `bridge_version`                                           | The version of the bridge on that Mac, blank until connected        |
| `latest_bridge_version`                                    | The newest bridge version released, blank until checked             |
| `bridge_update`                                            | yes, no or unknown: whether a newer bridge exists                   |
| `queue_waiting`                                            | How many commands are waiting in the bridge's queue                 |

Companion also lets you use its own local, page and connection variables in the
text fields of actions and feedbacks that accept variables, such as a song's
title.

### Knowing when the bridge is out of date

The module checks GitHub once a day, and again when it connects, for the newest
published bridge release. If it is newer than the bridge on a Mac, the variable
`bridge_update` becomes `yes` and the feedback "A newer bridge is available"
turns on. To see it, put that feedback on any button, or show
`$(<connection name>:bridge_version)` and `$(<connection name>:latest_bridge_version)`
in its text. To check at once after a release, press "Check for a newer bridge
now".

The check only tells you. The only thing the module sends is the
request itself, to `api.github.com`; it carries no names, addresses or settings.
Unticking **Check for a newer bridge** stops it.

### Updating a bridge from Companion

The action **Install the newest bridge (press twice)** asks the bridge on that
Mac to install the newest release and restart. The first press only arms it, for
10 seconds (feedback "Bridge update is waiting for a second press"); the second
installs it. While it runs, the feedback "The bridge is updating" is on and
`$(<connection name>:update_status)` (variable `update_status`) says what is
happening. The Mac is up to
date when its bridge comes back with the new version. Music keeps playing, and
the Mac cannot be controlled for about half a minute. If another command is
running when you ask, nothing is installed and the button shows "Busy, retry";
press twice again.

It works only on a Mac where **Allow Companion to install updates** is ticked in
the bridge's menu, with remote control on. Each Mac needs one update by hand to
reach a bridge that has this option.

**Before you use it on a Mac nobody is at:** macOS could block the update or
drop the permission to control Music, and the bridge cannot tell that the
permission was lost. An update that stops half way needs someone at the Mac.
Update one Mac first, check that it still plays, then do the rest.

### Presets

Presets are in sections: **Transport** (play, pause, clear, next, previous,
volume, mute, fade out and crossfade), **Now playing** (now playing and time left), **Shuffle and
repeat** (shuffle on or off, what to shuffle by, and each repeat setting; green
while current), **Bridge** (install the newest bridge), **Default playlist**, and
**Playlists** (one button per playlist on the Mac, shown once the Mac has been
reached).

### Troubleshooting

| What you see                                        | What to do                                                                                                                                                                                                          |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status: "Enter the Mac address and the bridge port" | Fill in both settings.                                                                                                                                                                                              |
| Status shows a connection failure                   | Check that the bridge is running, the address and port are right, and the Mac's bridge lists this Companion under **Change Companion address…**. The bridge's menu line **Last refused** shows who was turned away. |
| Status: "Music is not running on that Mac"          | Open Music, or use the Open Music action.                                                                                                                                                                           |
| Status: "Remote control is switched off on the Mac" | Tick **Allow remote control** in the bridge's menu.                                                                                                                                                                 |
| Status mentions macOS permission                    | In System Settings, Privacy & Security, Automation, allow Apple Music Bridge to control Music.                                                                                                                      |
| Button: "Nothing to play" or "Nothing loaded"       | Choose a song or playlist in Music first.                                                                                                                                                                           |
| Button: "No effect"                                 | Music accepted the command but nothing changed. Look at Music on that Mac.                                                                                                                                          |
| Button: "Not found"                                 | No playlist or song has that name. Check the spelling, or refresh the playlist list.                                                                                                                                |
| Button: "No default"                                | Set the connection's Default playlist.                                                                                                                                                                              |
| Button: "Update bridge"                             | The bridge is older than this action needs. Update it.                                                                                                                                                              |
| Button: "Updates not allowed"                       | Tick **Allow Companion to install updates** in the bridge's menu on that Mac.                                                                                                                                       |
| Button: "Needs a visit"                             | An earlier update did not finish. On that Mac, choose the menu line that removes the kept version.                                                                                                                  |
| Button: "Update failed"                             | The variable `last_error` says why. If it names a `.apple-music-bridge-update` folder, someone has to go to that Mac.                                                                                               |
| Button: "Cannot update"                             | That bridge cannot install this release. `last_error` says why.                                                                                                                                                     |
| Button: "Already updating" or "Up to date"          | Nothing to do.                                                                                                                                                                                                      |
| Button: "Not linked"                                | Companion is not connected to the bridge.                                                                                                                                                                           |
| Button: "No answer" or "Busy, retry"                | The Mac was slow. Press again.                                                                                                                                                                                      |
| Button: "Control is off"                            | Remote control is switched off on the bridge.                                                                                                                                                                       |
