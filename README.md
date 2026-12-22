# ChessCode

A local React, TypeScript and chess.js app. Use Node.js 22.12+ or a newer supported Node release and npm. Tested with Node 26.

## Local setup

~~~sh
npm ci
npm run dev -- --host 127.0.0.1
~~~

Open http://127.0.0.1:5173/ or the address Vite prints. Dependencies are downloaded during installation. All conversion, replay, fonts and file operations run locally. Choose Encrypt message or Decrypt PGN on the home page. Click ChessCode to return home. The app keeps inputs in memory until reload.

## Using the app

- In Encrypt, type text and click Encrypt message. Copy PGN or Download exports every game in order.
- In Decrypt, paste PGN, drop a file on the input, or choose Upload PGN. Click Decrypt PGN to reveal the message and replay. Use Encrypt another message or Decrypt another PGN to reset the active tool. Right-click or tap a square to toggle its highlight. Right-drag or drag on touchscreens to draw an arrow. Repeat an arrow to remove it. Left-click to clear annotations. Use the speaker to mute local replay sounds. On compact screens choose Input, Moves, Mapping or Bits alongside the board. Headers, comments and variations carry no data. Export produces clean mainlines with standard headers.
- Use the arrows, slider, move list or bit groups to navigate. Each selected ply shows the board after the move and the mapping from just before it. At ply zero the board and mapping show the starting position.
- PGN must start each game from the standard position. Separate games with result markers and blank lines. Keep every game in order. Empty submissions are rejected.

## Format

UTF-8 bytes are read most significant bit first. Sort legal UCI moves in descending order, including promotion suffixes. For n moves use k = floor(log2(n)), keep M = 2^k moves, and assign values 0, M-1, 1, M-2, ... with exactly k bits each. One legal move uses zero bits. A game ends according to chess.js isGameOver(), including recognized draws. Start a new game only if bits remain.

The initial 20 moves give 16 choices and 4 bits. A is 01000001. The first group 0100 maps to e2e4 and 0001 then maps to g8h6. Decrypt 1. e4 Nh6 to recover A.

Only the final short group is right-padded with zeros. Decrypt concatenates the mainlines before removing the incomplete zero suffix and validating strict UTF-8. Underlining marks padding. This format has no checksum or length field. A changed or truncated game may still yield valid text. The Encrypt and Decrypt labels describe reversible chess notation. Anyone with the moves can recover the text without a key.

## Verification

~~~sh
npm test
npm run build
~~~

For an optional browser test, leave the dev server running on 127.0.0.1:5173 and run in a second terminal

~~~sh
npx playwright install chromium
npm run smoke
~~~

Alternatively set CHROME to an existing Chromium executable. The browser test saves preview.png and checks replay, clipboard, file download and upload, invalid input, mobile width and multiple games.



