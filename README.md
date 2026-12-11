# companion-module-apple-music

A [Bitfocus Companion](https://bitfocus.io/companion) module that controls the
Music app on a Mac and shows what it is playing: transport, volume and mute,
playlists, single songs, time left, and a default playlist for each connection.

It works through [Apple Music Bridge](https://github.com/ubahmapk/apple-music-bridge),
a small menu bar app that runs on each Mac. Install the bridge first. Not
affiliated with or endorsed by Apple. Released under the MIT license.

## Install in Companion

1. Download the `.tgz` file from the [Releases page](https://github.com/ubahmapk/companion-module-apple-music/releases).
2. In Companion 5, open the **Modules** page, choose **Import module package**,
   and select the file.
3. Add a connection from **Apple Music** and follow the setup in
   [HELP.md](./companion/HELP.md). The same text appears in Companion's help
   panel for the module.

The module needs Companion 5. The bridge must be version 0.2.0 or newer for Mute
and Clear.

## What it sends

Once a day the module asks GitHub (`api.github.com`) for the newest
apple-music-bridge release, so a button can show when a Mac is behind. The
request carries no names, addresses or settings. A tick-box in each connection's
settings turns it off. Everything else goes only to the Macs you configure.

## Status

Tried with Companion 5.0.2 and 5.1.4 (in Docker) and the real bridge on one Mac.
On 5.0.2 the package from the 0.2.0 release installed, the connection read live
state, and every bridge command was checked over HTTP. Not yet tried: pressing
the module's buttons in Companion, and a physical network.

## More

- [companion/HELP.md](./companion/HELP.md): setup, every action, feedback,
  variable and preset, and troubleshooting.
- [CHANGELOG.md](./CHANGELOG.md): what changed in each version.
- [LICENSE](./LICENSE).

## Development

Needs Node 26 and Yarn 4 (`corepack enable`, or Volta).

```
yarn install
yarn build     # compile
yarn lint
yarn test
yarn package   # builds the .tgz Companion can import
```

Every action, feedback and option needs a description or tooltip, and every
action, feedback and variable must be named in `companion/HELP.md`. Tests check
both. Notable changes go in [CHANGELOG.md](./CHANGELOG.md), which follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/): add a line under
**Unreleased** with each change a user would notice.

Built on `@companion-module/base` 2.1.3, pinned exactly because Companion 5.0.2
accepts base 2.0 to 2.1 only.
