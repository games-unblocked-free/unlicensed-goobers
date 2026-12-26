# Unlicensed Goobers

A silly physics FPS for the browser, by Silly Studios. Every life hands you three random weapons and no training.

## What is in it

- **3 modes:** Free For All, Team Battle, Capture the Undies
- **5 maps:** Soggy Bottom Baths, Gnome Man's Land, Greasy Spoon Street, The Permit Office, The Fun Pier
- **22 weapons:** a primary, a secondary and a melee weapon at random each life, tuned to the same power
- **Bots** that fill any lobby up to 6 goobers and make room when real people join. Lobbies hold 8 people
- **Coins, hats, faces, dances and death animations.** Looks only. Nothing you can buy makes you better

## Controls

| Key | Does |
| --- | --- |
| W A S D, Space | Move, jump |
| Left Shift while running | Slide |
| Left mouse, right mouse | Shoot, aim or use the melee special |
| 1 2 3, mouse wheel, Q | Swap weapon |
| F | Quick melee |
| R, G | Reload, dance |
| Tab, Enter | Scoreboard, chat |

Everything can be rebound in Settings.

## How online play works

```
 browser A ---- lobby list, join codes, WebRTC handshake ----> Cloudflare Worker
     \                                                              |
      \==== movement, shots, hits (WebRTC, peer to peer) ==== browser B
```

The Worker in `server/` only lists lobbies and introduces players to each other. After that, all game traffic goes directly between browsers. One player's browser is the host: it runs the bots, the clock and the damage. If the host leaves, another player takes over and the round carries on.

Some very strict networks block direct connections, and there is no relay server, so those players will be told to try another lobby.

## Run it yourself

```sh
cd server && npm install && npx wrangler dev     # lobby server on :8787
cd client && npm install && npx vite             # game on :5173
```

Then open `http://localhost:5173/?lan&server=http://localhost:8787`.

`npm run sim` in `client/` makes bots fight without graphics and prints weapon balance numbers.

## Deploy it

- **Game:** every push to `main` builds `client/` and publishes it to GitHub Pages (`.github/workflows/pages.yml`).
- **Lobby server:** `cd server && npx wrangler deploy`. To use a different address, build the client with `VITE_LOBBY=https://your-worker.workers.dev`.

## Credits

See [CREDITS.md](CREDITS.md). All sounds and particle art are CC0.
