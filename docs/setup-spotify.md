# Connect Spotify

[Add Play On, Wisconsin to Chrome](https://chromewebstore.google.com/detail/wisc-on/ookaaacholchidhphlbpaffmphhfljgc) from the Chrome Web Store first. You also need a Spotify developer app of your own. The account that owns it needs Premium.

## If you already have a Rawk On app

The same app works for both extensions. Each has its own login address, so add this one next to the one already there:

```
https://ookaaacholchidhphlbpaffmphhfljgc.chromiumapp.org/
```

That's the address for the Chrome Web Store copy. If you built the extension from the code, use `https://jbkedgoaekegoombclnmjadflmnhbfdl.chromiumapp.org/` instead. Settings always shows the right one.

1. Open your app at <https://developer.spotify.com/dashboard>, then **Settings** and **Edit**.
2. Add the address above to its **Redirect URIs**, with the slash at the end, and save. Leave Rawk On's address in place.
3. Copy the app's **Client ID**.
4. Click the extension's icon, open **Settings and login**, choose **Spotify**, paste the ID, click **Save**, then **Log in to Spotify**.

## If you don't

1. Choose **Create app** at <https://developer.spotify.com/dashboard>.
2. Add the login address shown in the extension's settings as a **Redirect URI**, and tick **Web API**.
3. Under **User Management**, add the name and email of the account you listen with.
4. Paste the app's **Client ID** into the extension's settings, click **Save**, then **Log in to Spotify**.

No client secret is needed. Login uses PKCE.

## If it doesn't work

| What you see | What to do |
| --- | --- |
| `INVALID_CLIENT: Invalid redirect URI` | The address in the dashboard has to match the one in Settings exactly, slash included. |
| `403` when adding, though login worked | Check Premium on the account that owns the app, and that the account you log in with is under **User Management**. |
