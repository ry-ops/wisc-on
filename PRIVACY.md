# Play On, Wisconsin privacy policy

Effective 2026-12-29

Play On, Wisconsin is a Chrome extension that adds pieces from the WPR Music playlist page to playlists on your own TIDAL or Spotify account. It has no server, no analytics and no ads. Its developer receives nothing from it.

## What it reads

On the WPR Music playlist (a frame served by `cadence.nprstations.org`), it reads the pieces listed there: title, show, air time, composer, performers and album. It runs on no other page.

## What it stores

These stay in Chrome's local storage on your computer:

- the login tokens TIDAL or Spotify issues when you log in. Play On, Wisconsin never sees your password.
- your settings: which service you use, and the client ID of its developer app
- which playlists it made, and which tracks it put in them, so nothing is added twice

## What it sends, and to whom

When you click an Add button, it sends the piece's title, composer, performers or album to the service you chose, TIDAL or Spotify, to search for it. It then creates a playlist and adds tracks to it on your account. Your login token goes with those requests. Nothing is sent to anyone else, and nothing is sold or used for any other purpose.

TIDAL's login permission also covers basic account information. The extension doesn't look it up or store it.

What TIDAL and Spotify do with these requests is covered by their own privacy policies.

## Removing your data

**Log out** in Settings deletes that service's login tokens. **Forget playlists** deletes the record of playlists. Removing the extension deletes everything it stored. Playlists already on your account stay there until you delete them. You can also remove the extension's access in your TIDAL or Spotify account settings.

## Questions

Open an issue at <https://github.com/ry-ops/wisc-on/issues>.

Play On, Wisconsin is an unofficial listener project, not affiliated with or endorsed by Wisconsin Public Radio, NPR, TIDAL or Spotify.
