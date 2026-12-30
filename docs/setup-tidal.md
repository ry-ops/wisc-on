# Connect TIDAL

You need a TIDAL subscription. The extension comes with its own TIDAL developer app, so there is nothing to set up:

1. [Add Play On, Wisconsin to Chrome](https://chromewebstore.google.com/detail/wisc-on/ookaaacholchidhphlbpaffmphhfljgc) from the Chrome Web Store.
2. Click the extension's icon, open **Settings and login** and choose **TIDAL**.
3. Click **Log in to TIDAL** and approve the login in the tab that opens.

## Using your own developer app

You only need this if you'd rather not use the built-in one.

1. Create an app at <https://developer.tidal.com/dashboard>.
2. Allow these scopes: `user.read`, `playlists.read`, `playlists.write`, `search.read`.
3. Paste the app's **Client ID** into the extension's settings and click **Save**. Your login address now shows above it.
4. Add that address to the app's **Redirect URIs**, with the slash at the end, and save.
5. Click **Log in to TIDAL**.

No client secret is needed. Login uses PKCE.

## For the maintainer

The built-in app's redirect list needs one address for each extension ID. Both are in it, and both have to stay, or that copy can't log in:

- From the Chrome Web Store: `https://ookaaacholchidhphlbpaffmphhfljgc.chromiumapp.org/`
- Loaded unpacked: `https://jbkedgoaekegoombclnmjadflmnhbfdl.chromiumapp.org/`

## If it doesn't work

| What you see | What to do |
| --- | --- |
| A redirect or client error on the login page | If you use your own developer app, its address has to match the one in Settings exactly, slash included. If you use the built-in one, tell me at <https://github.com/ry-ops/wisc-on/issues>. |
| "Your TIDAL login expired" | Log in again from Settings. |
