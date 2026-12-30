<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.svg"><img src="docs/readme/hero-light.svg" width="100%" alt="Play On, Wisconsin: what WPR Music plays, in your playlist. The Wisconsin State Capitol at sunrise, with a radio mast sending rings across the sky."></picture></p>

# Play On, Wisconsin: save WPR Music playlists to TIDAL or Spotify

Play On, Wisconsin is a free Chrome extension for people who listen to WPR Music, Wisconsin Public Radio's music network. It puts buttons on the [WPR Music playlist](https://www.wpr.org/music/wpr-music-network-playlists) page, and one click saves the recording that aired to a playlist on your own TIDAL or Spotify account.

**[Add Play On, Wisconsin to Chrome](https://chromewebstore.google.com/detail/wisc-on/ookaaacholchidhphlbpaffmphhfljgc)**, free from the Chrome Web Store. Then [log in to TIDAL](docs/setup-tidal.md) or [connect Spotify](docs/setup-spotify.md).

It used to be called Wisc On. The Chrome Web Store calls it Wisc On until version 0.1.2 is out.

It's the public-radio sibling of [Rawk On](https://github.com/ry-ops/rawk-on), built for a page where the next piece might be a wind quintet, a Coltrane side or a folk song.

**[See it work](https://ry-ops.github.io/wisc-on/)**: step through each button, run the matcher in your browser, and play a whole day of WPR Music on one record.

**Guides**: [save WPR Music to TIDAL](https://ry-ops.github.io/wisc-on/tidal/) · [save WPR Music to Spotify](https://ry-ops.github.io/wisc-on/spotify/) · [the shows it works with](https://ry-ops.github.io/wisc-on/shows/) · [what's next](ROADMAP.md)

> It works on the live WPR page with TIDAL. Spotify is only tested with a stand-in so far.

## What it does

Point at any piece in the playlist:

- **Add** puts that piece in the show's playlist for the day it aired. For a symphony, that's every movement.
- **Add hour** adds what the show played in that hour.
- **Add show** adds the whole broadcast, scrolling the page to read it.

Each show gets its own playlist, like `WPR Simply Folk with Sile Shigley - 2026-12-20`. Nothing is added twice.

## One click, start to finish

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/journey-dark.svg"><img src="docs/readme/journey-light.svg" width="100%" alt="A piece goes from WPR’s playlist page, through Play On, Wisconsin in your browser, to a playlist on TIDAL or Spotify, in four steps: read the row, search, check, save."></picture>

This is a real one: the Emperor Waltz, aired December 29, 2026. WPR writes the conductor as "Pretre" and the orchestra in English. TIDAL has "Georges Prêtre" and "Wiener Philharmoniker". The extension knows they're the same people, and that Mariss Jansons isn't.

## How it reads WPR's page

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/page-dark.svg"><img src="docs/readme/page-light.svg" width="100%" alt="The extension scrolls WPR’s list up until the previous show appears, then down until the next one, collecting all 15 pieces of Drivetime Classics."></picture>

WPR's playlist is one long list with no headings between shows, and only the few rows near your screen exist at any moment. To add a whole show, the extension starts at the row you clicked and scrolls both ways until it meets a different show.

It finds each field by the label a screen reader would use, like "COMPOSER:", because the page's internal names change. If WPR's labels ever change, the buttons disappear instead of guessing.

## The right recording, or nothing

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/matcher-dark.svg"><img src="docs/readme/matcher-light.svg" width="100%" alt="Four recordings go through four checks: same piece, same players, all of it, and right length. One passes and is added. The others stop at the check they fail."></picture>

There are hundreds of recordings of "Autumn Leaves" and of Beethoven's Fifth. Play On, Wisconsin adds one only when the performers or the album match what WPR lists. Otherwise it adds nothing and says why.

Live concerts, Metropolitan Opera matinees and unspecified "excerpts" are always left out, since there's no recording of what aired. [ADR 0001](docs/adr/0001-match-works-not-just-songs.md) has the reasoning.

If WPR names the album, that counts too: it can settle who is playing, and it can stand in for a missing movement.

## Logging in

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/login-dark.svg"><img src="docs/readme/login-light.svg" width="100%" alt="Your browser makes a secret and sends only its fingerprint. You log in on TIDAL’s or Spotify’s own page. Your browser trades the code it gets back, plus the secret, for a login token."></picture>

You type your password on TIDAL's or Spotify's page, never in the extension. This is a standard login called PKCE, made for apps that can't keep a password of their own. The login token stays in Chrome's storage on your computer.

## TIDAL or Spotify

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/saving-dark.svg"><img src="docs/readme/saving-light.svg" width="100%" alt="A switch picks TIDAL or Spotify, and the same tracks land in a playlist on the one you chose."></picture>

You pick one in Settings. The reading and the matching are the same for both. The rest differs a little:

| | TIDAL | Spotify |
| --- | --- | --- |
| Login opens in | A normal tab | Chrome's login window |
| Developer app | The extension's own, already filled in | One you make |
| Results it checks per search | Up to 20 | Up to 10 |
| Tracks sent at a time | 20 | 100 |
| New playlists are | Unlisted | Private |
| Tested | On the live service | With a stand-in |

## Install

1. Open [Play On, Wisconsin in the Chrome Web Store](https://chromewebstore.google.com/detail/wisc-on/ookaaacholchidhphlbpaffmphhfljgc) and click **Add to Chrome**, then **Add extension**.
2. Connect a service: [TIDAL](docs/setup-tidal.md) or [Spotify](docs/setup-spotify.md). TIDAL needs only a login. Spotify needs a developer app of your own.
3. Open the [WPR Music playlist](https://www.wpr.org/music/wpr-music-network-playlists), point at a piece and click **Add**. If the page was already open, refresh it first.

Chrome warns that the extension can "read your browsing history". That's how Chrome describes the permission it uses to notice when your TIDAL login is done. It keeps no history and sends none anywhere.

It has its own extension ID, so it runs next to Rawk On.

The store has version 0.1.1. If you have an earlier one, Chrome updates it on its own.

### Coming in 0.1.2

The code here is ahead of the store copy. What the store copy doesn't have yet:

- **The new name.** Wisc On becomes Play On, Wisconsin in the store, the popup and Settings. Chrome updates it on its own, and your login, your settings and the record of your playlists stay as they are.

### From the code

For developers, or to try the newest changes early. You need Node 20 or later.

```sh
npm install
npm run build
```

1. If you have the store copy, turn it off in `chrome://extensions`, or you'll see two sets of buttons.
2. On the same page, turn on **Developer mode**.
3. Click **Load unpacked** and choose the `dist` folder.
4. Connect a service, as above. This copy has its own login and its own [Spotify login address](docs/setup-spotify.md).

## If something goes wrong

**The Add buttons don't show**

1. Point at a piece on the WPR Music playlist. The buttons show only on that piece.
2. Refresh the WPR page. If it was open when the extension was installed or updated, it needs this once.
3. Still nothing? Open `chrome://extensions`, turn Play On, Wisconsin off and on again, then refresh the WPR page.

**It says "Already in", but the piece isn't in the playlist**

The extension remembers what it added, even if you've removed it since. In Settings, click **Forget playlists** twice, then add the piece again. It goes into a new playlist, and the old one stays.

**Login or developer app errors:** see the setup steps for [TIDAL](docs/setup-tidal.md#if-it-doesnt-work) or [Spotify](docs/setup-spotify.md#if-it-doesnt-work).

## Questions

### How do I save what WPR Music plays to TIDAL or Spotify?

Add Play On, Wisconsin from the Chrome Web Store and connect TIDAL or Spotify. Then open the WPR Music playlist page, point at a piece and click **Add**. It looks for the recording that aired and puts it in a playlist on your account.

### How do I find out what WPR Music played?

WPR's playlist page lists what aired, with the time, the show and usually the performers. Its Program and date boxes let you look up an earlier broadcast.

### Which WPR shows does it work with?

Thirteen WPR Music shows list their recordings, including Simply Folk, Evening Jazz and Drivetime Classics. Play On, Wisconsin works from those listings.

### How much of a show does it find?

I've run three whole shows through TIDAL. It found 12 of 15 pieces from Drivetime Classics on December 29, 2026, 54 of 57 from Simply Folk on December 27, and 34 of 40 from Evening Jazz on December 26.

### What if the Add buttons don't show?

Point at a piece, since the buttons show only there. If they still don't appear, refresh the WPR page. A page that was open when the extension was installed or updated needs that once.

### Is this the same as Wisc On?

Yes. Wisc On was its first name. It's the same extension, so your login, your settings and your playlists carry over.

### Is it free?

Play On, Wisconsin is free. The music service isn't: you need a TIDAL subscription, or a Spotify developer app whose owner has Premium.

### Which browsers does it work in?

Chrome on a computer. I haven't tested it in other browsers, and Chrome on a phone doesn't run extensions.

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
| `npm run readme` | Draw the pictures on this page again (needs Node 24) |

```
src/content      reads the playlist and draws the buttons
src/shared       the matcher (match, work, people, text) and settings
src/background   TIDAL, Spotify, logins and playlists
test/fixtures    72 rows captured from the page
site             the website, built from the files above
docs/readme      the pictures on this page, drawn by site/readme.mjs
```

The pictures are plain SVG with no scripts. They follow GitHub's light and dark themes, and hold still if your computer is set to reduce motion.

## Not affiliated

An unofficial listener project, not affiliated with or endorsed by Wisconsin Public Radio, NPR, TIDAL or Spotify.
