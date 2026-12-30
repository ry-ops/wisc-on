<p align="center"><img src="public/icons/icon-128.png" width="96" alt=""></p>

<h1 align="center">Wisc On</h1>

<p align="center"><b>What airs on WPR Music, in a daily TIDAL or Spotify playlist.</b></p>

A Chrome extension that puts buttons on the [WPR Music playlist](https://www.wpr.org/music/wpr-music-network-playlists). It's the public-radio sibling of [Rawk On](https://github.com/ry-ops/rawk-on), built for a page where the next piece might be a wind quintet, a Coltrane side or a folk song.

**[See it work](https://ry-ops.github.io/wisc-on/)**: step through each button, run the matcher in your browser, and play a whole day of WPR Music on one record.

> Version 0.1.0. It works on the live WPR page with TIDAL. Spotify is only tested with a stand-in so far.

## What it does

Point at any piece in the playlist:

- **Add** puts that piece in the show's playlist for the day it aired. For a symphony, that's every movement.
- **Add hour** adds what the show played in that hour.
- **Add show** adds the whole broadcast, scrolling the page to read it.

Each show gets its own playlist, like `WPR Simply Folk with Sile Shigley - 2026-12-20`. Nothing is added twice.

## The right recording, or nothing

There are hundreds of recordings of "Autumn Leaves" and of Beethoven's Fifth. Wisc On adds one only when the performers or the album match what WPR lists. Otherwise it adds nothing and says why.

Live concerts, Metropolitan Opera matinees and unspecified "excerpts" are always left out, since there's no recording of what aired. [ADR 0001](docs/adr/0001-match-works-not-just-songs.md) has the reasoning.

## Install

You need Node 20 or later.

```sh
npm install
npm run build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `dist` folder.
3. Connect a service: [TIDAL](docs/setup-tidal.md) or [Spotify](docs/setup-spotify.md). TIDAL needs only a login. Spotify needs a developer app of your own.

It has its own extension ID, so it runs next to Rawk On.

## Privacy

Logins and the record of your playlists stay in Chrome's local storage. The extension talks to TIDAL or Spotify and to nobody else, and it only runs in the playlist frame. There are no analytics. See the [privacy policy](PRIVACY.md).

## Development

| Command | What it does |
| --- | --- |
| `npm run dev` | Build and reload as you edit |
| `npm test` | Run the tests |
| `npm run typecheck` | Check types |
| `npm run pack` | Build a zip without the pinned key |
| `npm run site` | Build the website into `_site` (needs Node 24) |

```
src/content      reads the playlist and draws the buttons
src/shared       the matcher (match, work, people, text) and settings
src/background   TIDAL, Spotify, logins and playlists
test/fixtures    72 rows captured from the page
site             the website, built from the files above
```

## Not affiliated

An unofficial listener project, not affiliated with or endorsed by Wisconsin Public Radio, NPR, TIDAL or Spotify.
