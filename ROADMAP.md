# Roadmap

What's next for Wisc On, in the order I plan to do it. Updated December 30, 2026.

## Next up

1. **Rerun Simply Folk with the title fix.** The first run found 52 of 57 pieces. The fix for "(Bonus Track)" and "W. The Secret Sisters" should add two more.
2. **Get version 0.1.0 through Chrome Web Store review.** It was submitted on December 29, 2026. Once it's approved:
   - Install the store copy and log in to TIDAL with it. The store copy has a different extension ID, so this login hasn't been tested yet.
   - Put the store link in the README and on the website, in place of "in review" and the build steps.
3. **Submit version 0.1.1.** It carries the title fix and a troubleshooting section in Settings, which 0.1.0 doesn't have.
   - Raise the version in `package.json`, then run `npm run pack`.
   - Upload the new zip in the store dashboard, and set the listing's homepage to the website.
4. **Help people find it.**
   - Add the website to Google Search Console and Bing Webmaster Tools, and submit its sitemap in both.
   - Upload a social preview picture in the GitHub repository's settings.
   - Link to Wisc On from Rawk On's README and from my main site.

## Then

- **Test Spotify for real.** So far it has only run against a stand-in.
- **Have someone else log in to TIDAL.** Only my account has used it.
- **Run more shows.** Evening Jazz and The River Flows are the ones most unlike what I've tried.
- **Check the website in Safari and Firefox.** I've only looked at it in Chrome.

## Maybe later

- **Medleys with different names.** WPR says "Martinmas Time/Hornpipes" where TIDAL says "Martinmas Time/Hornpipe: The Little Stack of Wheat (Live)". Matching that safely needs more than a looser title check, which could let wrong songs in.
- **Other public radio stations.** Many use the same playlist page. Each one needs its fields checked first.
- **Other browsers.** Edge and Brave are built on the same base as Chrome, so they may already work.

## Done

- **December 30, 2026:** website, animated README, list of shows, first Simply Folk run, title fix, guide pages for TIDAL, Spotify and shows.
- **December 29, 2026:** version 0.1.0 submitted to the store, first whole show run through TIDAL (Drivetime Classics, 12 of 15 pieces).
