# ADR 0001: Match works as well as songs, and keep one playlist per show

## Status

Accepted, 2026-12-29

## Context

Play On, Wisconsin (called Wisc On when this was written) is a sibling of [Rawk On](https://github.com/ry-ops/rawk-on), which files songs from The Current into daily TIDAL or Spotify playlists. WPR Music's playlist page looks like the same job, but three things differ.

**The page.** The playlist is an NPR Cadence widget in an iframe. It is one flat list with no hour or show headings, and only the rows near the viewport exist: 5 to 12 at a time out of 100 or more. Older rows load on reaching the top.

**The music.** One page covers classical, jazz, folk, world music, film scores and opera. A classical row names a *work*, and music services sell *tracks*: "Bucolic Suite" is four of them. Dozens of recordings share the same title, so a title match alone is close to worthless.

**The rows.** The fields follow the host, not the genre. Hosted classical has COMPOSER with ENSEMBLES, CONDUCTOR and SOLOISTS. Overnight classical and The River Flows use COMPOSER with ARTIST, like jazz. Folk has ARTIST and ALBUM. Album names are sometimes missing or misspelled.

## Decision

### The row picks the matcher, not the show

A row with no composer is a song. A row with a composer is a work when it also has a conductor or ensemble, or its title has a catalogue number, opus, key, number or movement. A row that could be either tries the other matcher before giving up. There is no list of shows in the code, so a new program or a schedule change needs no release.

### A work means every movement, by the people who aired

- The title is split into catalogue number, opus, number, key, name and part, so "K. 467: II" asks for one movement and "K. 467" for all three.
- The performers on the recording must be the ones WPR names, or the album must be the one WPR names. A recording by someone else is refused, even when it is the only one found.
- All movements must be there, in order, with none skipped, unless the album is the one WPR names.
- A match much longer than the piece had on air is refused. That keeps a whole opera from standing in for a suite.

### A song means that recording, not that artist

Added December 30, 2026, after Evening Jazz matched a trio's tune to its pianist playing alone. Jazz players record the same tunes many times with different people, so one shared name isn't enough. A song needs one of these:

- the album WPR names
- everyone WPR lists
- at least two of the people WPR lists, and nobody it doesn't
- when WPR lists one artist, that artist credited first

### When it isn't clear, add nothing and say why

A wrong recording in a playlist is worse than a missing one, because nobody notices it. Each miss carries a reason, and adding a show lists every piece it left out.

Two kinds of rows are never searched:

- **Live broadcasts and concerts.** A Metropolitan Opera matinee is one row for the whole afternoon, with that day's cast. No recording of it exists to add, and a studio recording would be a different performance.
- **"Excerpts".** The page doesn't say which ones.

### One playlist per show, per day

Playlists are named `WPR <show> - <date>`, with both taken from the row. All three buttons (**Add**, **Add hour**, **Add show**) feed the same one, so folk never lands in the middle of the overnight classics and nothing is added twice. The date is the day it aired, not the day it was clicked. A playlist is created only once there is a track to put in it.

### What carries over from Rawk On

| Carried over | New |
| --- | --- |
| PKCE login, including TIDAL's login in a normal tab | Reading rows by their accessibility labels, since class names are generated |
| Token refresh, rate-limit retries, playlist endpoints | Collecting a show by scrolling the list |
| Local record of daily playlists and what's in them | Work, movement and performer matching |
| Settings, clearing the record, store packaging | Album lookups, to get every movement |

It is a separate repository and not a fork. The two share plumbing, but the page reader and the matcher have nothing in common, and Rawk On has features that make no sense here. The extension has its own ID, so both can be installed at once.

## Consequences

- Classical match rates will be lower than Rawk On's. That is the trade for not adding the wrong recording.
- A concerto takes one or two more requests than a song, for the album's track list.
- The reader depends on the page's labels ("COMPOSER:", "from … at …"). If Cadence changes them, the buttons disappear rather than misread rows.
- TIDAL search uses `/searchResults` and falls back to `/searchSuggestions`, the one Rawk On has proven in use. The first has only been checked against TIDAL's published API types.
- Other stations use the same widget. Adding one is a line in `src/shared/stations.ts`, after checking how that station fills in its fields.
