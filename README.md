# companion-module-apple-music

A [Bitfocus Companion](https://bitfocus.io/companion) module that controls the Music app on a Mac through [apple-music-bridge](https://github.com/ubahmapk/apple-music-bridge), a small program that runs on that Mac.

**Status: early development.** It plays and controls Music, plays playlists and songs by name, and shows the player state and time left. It has been tried in Companion 5.1.4 (Docker) against the real bridge on one Mac. It has not yet been tried on Companion 5.0.2, on macOS 26.5, or across a network.

See [HELP.md](./companion/HELP.md) for what it does and how to set it up, [CHANGELOG.md](./CHANGELOG.md) for what has changed, and [LICENSE](./LICENSE).

## Development

Needs Node 26 and Yarn 4 (`corepack enable`, or Volta).

```
yarn install
yarn build     # compile
yarn lint
yarn test
yarn package   # builds the .tgz Companion can import
```

Notable changes go in [CHANGELOG.md](./CHANGELOG.md), which follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/): add a line under **Unreleased** with each change a user would notice.

Built on `@companion-module/base` 2.1.3, pinned exactly because Companion 5.0.2 accepts base 2.0 to 2.1 only.
