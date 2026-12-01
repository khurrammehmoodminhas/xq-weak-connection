# xq-weak-connection

Opens Google Chrome on xiangqi.com (local or staging) with a small panel that makes **that
window's** connection weak on demand. Use it to test how live games behave when a player's network
stalls (XQ-5431). No admin rights or network tools needed, and the app itself is not changed.

## Setup (once)

1. Node.js installed (`node -v`).
2. Google Chrome installed.
3. In this folder: `npm install`.

No Chrome? Run `npx playwright-core install chromium` once; the tool then uses that browser.

## Run

```bash
npm start                                # local: http://localhost:8080
npm start -- https://<staging-url>       # staging
```

A Chrome window opens with a dark panel at the bottom-left. Close the window to quit.

The panel can be moved out of the way: drag it by its title bar, or click **–** to shrink it to a
small round **NET** icon (red while stalled, green when connected). Click the icon to open the
panel again, or drag the icon somewhere else.

| Button  | What it does                                                                         |
| ------- | ------------------------------------------------------------------------------------ |
| Stall   | The connection goes silent but still looks open: what a weak mobile network does.    |
| Release | Traffic flows again, including what was held (a latency spike).                      |
| Drop    | The old connection dies and the network is back: the app has to reconnect.           |

While stalled, new connection attempts fail too. Only this window is affected: play the opponent
from a normal browser window or a phone.

## How to test a game

1. Sign in with player B in the test window, and with player A in a normal browser or on a phone.
2. Start a timed game (10 min + 2 min per move) and play one move each.
3. On B's turn click **Stall**, then play a move as B. Expect:
   - ~5s: banner "Weak connection. Sending your move…" with Reconnect; B's clock keeps running.
   - ~12s: banner "Connection lost. Reconnecting…".
4. Click **Release** or **Drop** (try both) at ~15s. Expect:
   - A gets the move within a second or two; B sees "Reconnected to match.".
   - Both boards show the same position; B's piece never jumps back.
5. Also try: a ~40s stall; tapping Reconnect during a stall; several stalls in one game; toggling
   Focus mode during a stall; a phone-width window.

Should never happen: clocks frozen with no message, a move vanishing without a message, the two
players seeing different positions, or a banner staying up after the connection is back.

## How it works

`index.js` starts Chrome through Playwright (`playwright-core`, no browser download) and loads two
scripts into the page before the site: `netshim.js` wraps the browser's `WebSocket` so traffic can
be held, released or dropped, and `panel.js` draws the buttons. While stalled, socket.io's polling
requests are also blocked, so a reconnect attempt fails the way it would with no network.
