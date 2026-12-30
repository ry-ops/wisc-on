# Roadmap

What's next for Wisc On, in the order I plan to do it. Updated December 30, 2026.

## Next up

1. **Get version 0.1.0 through Chrome Web Store review.** It was submitted on December 29, 2026. Once it's approved:
   - Install the store copy and log in to TIDAL with it. The store copy has a different extension ID, so this login hasn't been tested yet.
   - Put the store link in the README and on the website, in place of "in review" and the build steps.
2. **Add the website to Google Search Console and Bing.** This can be done now, while the review is pending.
   - Add `https://ry-ops.github.io/wisc-on/` as a site in Search Console and choose the "HTML tag" way to verify it.
   - Put that tag on the site, then submit the sitemap.
   - Do the same in Bing Webmaster Tools.
3. **Make jazz matching stricter.** Evening Jazz from December 26, 2026 matched 38 of 40 pieces on TIDAL, but at least two are the wrong recording.
   - One shared artist is enough for a song to match today. "So In Love" by Chick Corea's Akoustic Band trio matched a solo piano version, and Oscar Peterson's 1990 "Sweet Georgia Brown" matched one with a different drummer.
   - "Canadian Sunset", "Peter Gunn" and "Blues Everywhere" came from other albums than WPR named, and may be other recordings too.
   - Search for the other artists in a row, not only the first. "The Look of Love" by Rene Marie and the H2 Big Band was left out, though TIDAL has it under the band's name.
   - Name the artist, not the composer, when a song is left out.
4. **Submit version 0.1.1.** It carries the title fix and a troubleshooting section in Settings, which 0.1.0 doesn't have. The stricter jazz matching should go in it too.
   - Raise the version in `package.json`, then run `npm run pack`.
   - Upload the new zip in the store dashboard, and set the listing's homepage to the website.
5. **Help people find it.**
   - Upload a social preview picture in the GitHub repository's settings.
   - Link to Wisc On from Rawk On's README and from my main site.

## Then

- **Test Spotify for real.** So far it has only run against a stand-in.
- **Have someone else log in to TIDAL.** Only my account has used it.
- **Run more shows.** Evening Jazz again after the matching fix, then The River Flows, which mixes songs and classical pieces.
- **Check the website in Safari and Firefox.** I've only looked at it in Chrome.

## Maybe later

- **Medleys with different names.** WPR says "Martinmas Time/Hornpipes" where TIDAL says "Martinmas Time/Hornpipe: The Little Stack of Wheat (Live)". Matching that safely needs more than a looser title check, which could let wrong songs in.
- **Other public radio stations.** Many use the same playlist page. Each one needs its fields checked first.
- **Other browsers.** Edge and Brave are built on the same base as Chrome, so they may already work.

## Done

- **December 30, 2026:** website, animated README, list of shows, Simply Folk run through TIDAL (52 of 57 pieces, then 54 with the title fix), guide pages for TIDAL, Spotify and shows.
- **December 29, 2026:** version 0.1.0 submitted to the store, first whole show run through TIDAL (Drivetime Classics, 12 of 15 pieces).
