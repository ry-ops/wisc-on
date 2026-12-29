# Connect TIDAL

You need a TIDAL subscription and a developer app, which is free.

## If you already have a Rawk On app

The same app works for both extensions. Each has its own login address, so add this one next to the one already there:

```
https://jbkedgoaekegoombclnmjadflmnhbfdl.chromiumapp.org/
```

1. Open your app at <https://developer.tidal.com/dashboard>.
2. Add the address above to its **Redirect URIs**, with the slash at the end, and save. Leave Rawk On's address in place.
3. In Wisc On, open **Settings and login**, choose **TIDAL** and click **Log in to TIDAL**.

## If you don't

1. Create an app at <https://developer.tidal.com/dashboard>.
2. Add the login address shown in Wisc On's settings to its **Redirect URIs**.
3. Allow these scopes: `user.read`, `playlists.read`, `playlists.write`, `search.read`.
4. Paste the app's **Client ID** into Wisc On's settings, click **Save**, then **Log in to TIDAL**.

No client secret is needed. Login uses PKCE.

## If it doesn't work

| What you see | What to do |
| --- | --- |
| A redirect or client error on the login page | The address in the dashboard has to match the one in Settings exactly, slash included. |
| "Your TIDAL login expired" | Log in again from Settings. |
