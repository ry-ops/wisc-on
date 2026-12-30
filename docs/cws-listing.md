# Chrome Web Store listing

Published December 30, 2026 as Wisc On, and renamed with version 0.1.2: [Play On, Wisconsin](https://chromewebstore.google.com/detail/wisc-on/ookaaacholchidhphlbpaffmphhfljgc), item ID `ookaaacholchidhphlbpaffmphhfljgc`. For a new version, raise the number in `package.json`, run `npm run pack` and upload the zip to that item. Its ID and login address stay the same.

What to paste into the [developer dashboard](https://chrome.google.com/webstore/devconsole). Build the package with `npm run pack` and upload `wisc-on-v0.1.2.zip`. A zip made from `npm run build` is refused, because it still has the pinned `key`.

## Order of steps for a first upload

1. **New item**, then upload the zip.
2. Copy the item ID the store assigns. Add `https://<item id>.chromiumapp.org/` to the redirect list of the wisc-on app at <https://developer.tidal.com/dashboard>. Without it, nobody who installs from the store can log in to TIDAL.
3. Fill in the tabs below and submit.

The privacy policy and setup links point at this repository, so it has to be public before review.

## Store listing

**Name** and **summary** come from the manifest, so a new name reaches the store with the next zip. The description and the pictures don't: replace those by hand.

**Category:** Entertainment. **Language:** English (United States).

**Description**

```
Heard something good on WPR Music? Play On, Wisconsin puts it in a playlist on your own TIDAL or Spotify account.

It adds three buttons to each piece on the WPR Music playlist page:

- Add saves that piece. For a symphony, that means every movement.
- Add hour saves what the show played in that hour.
- Add show saves the whole broadcast.

Each show gets its own playlist for the day it aired, and nothing is added twice.

THE RIGHT RECORDING, OR NOTHING
There are hundreds of recordings of Beethoven's Fifth. It adds one only when the performers or the album match what WPR lists. When it can't be sure, it adds nothing and tells you why. Live concerts and unspecified excerpts are left out, since there is no recording of what aired.

GETTING STARTED
TIDAL: open Settings and log in. You need a TIDAL subscription.
Spotify: you need Spotify Premium and a free developer app of your own. The steps are linked in Settings.

PRIVATE
No analytics, no ads and no server. Your login stays in your browser, and the extension talks only to the music service you choose.

Play On, Wisconsin is an unofficial listener project, not affiliated with or endorsed by Wisconsin Public Radio, NPR, TIDAL or Spotify. It used to be called Wisc On.
```

**Images**, in `docs/store`: `screenshot-1-1280x800.png`, `screenshot-2-1280x800.png`, `promo-small-440x280.png`. Upload `store-icon-128.png` as the **Store icon**: the dashboard doesn't take it from the zip.

**Homepage URL:** `https://ry-ops.github.io/wisc-on/`. **Support URL:** `https://github.com/ry-ops/wisc-on/issues`.

## Privacy

**Single purpose**

```
Adds pieces listed on the WPR Music playlist page to playlists on the user's own TIDAL or Spotify account.
```

**Permissions**

| Permission | Justification |
| --- | --- |
| `storage` | Keeps the user's settings, login tokens and a record of the playlists it made, on their own device. |
| `identity` | Gets the extension's login redirect address, and opens Spotify's login window (OAuth with PKCE). |
| `webNavigation` | Detects when TIDAL's login page, opened in a normal tab, redirects back with the login code. TIDAL's login page does not load in the window chrome.identity opens. |
| Host permissions | `openapi.tidal.com`, `auth.tidal.com`, `login.tidal.com`, `api.spotify.com` and `accounts.spotify.com`: log the user in, search for the piece, and create and fill their playlist. The content script runs only on the playlist frame at `cadence.nprstations.org`, to read the listed pieces and show the buttons. |

**Remote code:** No.

**Data usage:** tick **Authentication information** (login tokens) and **Website content** (the listed pieces, sent to the chosen music service as a search). The three certifications below the list are yours to read and make.

**Privacy policy URL**

```
https://github.com/ry-ops/wisc-on/blob/main/PRIVACY.md
```
