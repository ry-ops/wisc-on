# Connect TIDAL

You need a TIDAL subscription. Wisc On comes with its own TIDAL developer app, so there is nothing to set up:

1. In Wisc On, open **Settings and login** and choose **TIDAL**.
2. Click **Log in to TIDAL** and approve the login in the tab that opens.

## Using your own developer app

You only need this if you'd rather not use the built-in one.

1. Create an app at <https://developer.tidal.com/dashboard>.
2. Allow these scopes: `user.read`, `playlists.read`, `playlists.write`, `search.read`.
3. Paste the app's **Client ID** into Wisc On's settings and click **Save**. Your login address now shows above it.
4. Add that address to the app's **Redirect URIs**, with the slash at the end, and save.
5. Click **Log in to TIDAL**.

No client secret is needed. Login uses PKCE.

## For the maintainer

The built-in app's redirect list needs one address for each extension ID:

- Loaded unpacked: `https://jbkedgoaekegoombclnmjadflmnhbfdl.chromiumapp.org/`
- From the Chrome Web Store: the store assigns the ID on the first upload. Add `https://<store id>.chromiumapp.org/` before the listing goes live, or store users can't log in.

## If it doesn't work

| What you see | What to do |
| --- | --- |
| A redirect or client error on the login page | The address in the app has to match the extension's exactly, slash included. |
| "Your TIDAL login expired" | Log in again from Settings. |
