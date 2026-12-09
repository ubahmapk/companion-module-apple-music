# companion-module-apple-music

A [Bitfocus Companion](https://bitfocus.io/companion) module that controls the Music app on a Mac through [apple-music-bridge](https://github.com/ubahmapk/apple-music-bridge), a small program that runs on that Mac.

**Status: early development (phase 2).** It connects, shows the player state, and has basic transport buttons. Playlists, song search, volume and seeking are not in yet. It has not yet been tried against a real bridge and a real Mac; the tests use a fake bridge.

See [HELP.md](./companion/HELP.md) for what it does and how to set it up, and [LICENSE](./LICENSE).

## Development

Needs Node 26 and Yarn 4 (`corepack enable`, or Volta).

```
yarn install
yarn build     # compile
yarn lint
yarn test
yarn package   # builds the .tgz Companion can import
```

Built on `@companion-module/base` 2.1.3, pinned exactly because Companion 5.0.2 accepts base 2.0 to 2.1 only.
