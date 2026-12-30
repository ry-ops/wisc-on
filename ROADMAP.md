# Roadmap

What's next for Wisc On, in the order I plan to do it. Updated December 30, 2026.

## Next up

1. **Try the store copy.** Version 0.1.0 is [in the Chrome Web Store](https://chromewebstore.google.com/detail/wisc-on/ookaaacholchidhphlbpaffmphhfljgc).
   - Install it and log in to TIDAL. The store copy has a different extension ID, so this login hasn't been tested yet. Its login address is in the TIDAL app.
   - Finish the how-to video with the real store page, then post it. The rest of it is made.
2. **Add the website to Google Search Console and Bing.**
   - Add `https://ry-ops.github.io/wisc-on/` as a site in Search Console and choose the "HTML tag" way to verify it.
   - Put that tag on the site, then submit the sitemap.
   - Do the same in Bing Webmaster Tools.
3. **Submit version 0.1.1.** It carries the title fix, stricter jazz matching and a troubleshooting section in Settings, which 0.1.0 doesn't have.
   - Raise the version in `package.json`, then run `npm run pack`.
   - Upload the new zip in the store dashboard, and set the listing's homepage to the website.
   - Once it's live, take "Coming in 0.1.1" and the two other mentions of 0.1.1 out of the README, and change its "The store has version" line. The website follows.
4. **Help people find it.**
   - Upload a social preview picture in the GitHub repository's settings.
   - Link to Wisc On from Rawk On's README and from my main site.

## Then

- **Test Spotify for real.** So far it has only run against a stand-in.
- **Have someone else log in to TIDAL.** Only my account has used it.
- **Run The River Flows.** It mixes songs and classical pieces, so it's the one most unlike what I've tried.
- **Check the website in Safari and Firefox.** I've only looked at it in Chrome.

## Maybe later

- **Medleys with different names.** WPR says "Martinmas Time/Hornpipes" where TIDAL says "Martinmas Time/Hornpipe: The Little Stack of Wheat (Live)". Matching that safely needs more than a looser title check, which could let wrong songs in.
- **Other public radio stations.** Many use the same playlist page. Each one needs its fields checked first.
- **Other browsers.** Edge and Brave are built on the same base as Chrome, so they may already work.

## Done

- **December 30, 2026:** version 0.1.0 published in the Chrome Web Store, store link in the README and on the website, website, animated README, list of shows, Simply Folk run through TIDAL (52 of 57 pieces, then 54 with the title fix), guide pages for TIDAL, Spotify and shows, stricter jazz matching, Evening Jazz run through TIDAL (34 of 40 pieces).
- **December 29, 2026:** version 0.1.0 submitted to the store, first whole show run through TIDAL (Drivetime Classics, 12 of 15 pieces).
