# AI helper for the UBFalcons 3D car page

This small program sits between the page and Claude. It keeps the API key secret, counts the questions and lets only our page ask.

How it runs
- It is online on Cloudflare (free) as `falcons-ask`. Cloudflare is connected to this folder, so every change on the main branch goes online by itself in about a minute.
- The Claude API key is saved in Cloudflare as a secret: open `falcons-ask`, Settings, Variables and secrets, `ANTHROPIC_API_KEY`.
- The page finds the helper with the address in `falcons/config.json`.

To change the key
1. Make a new API key at https://platform.claude.com/keys/api-keys
2. Paste it over the old one in Cloudflare and save.

The key must only be typed in Cloudflare. Never put it in a file on GitHub.

Limits are in `wrangler.jsonc`: 30 questions a minute and 400 a day from one internet connection (a whole campus can share one), 1500 a day for everyone together. When a limit is reached, or the key stops working, the page answers from the car notes.
What the AI knows is in `src/notes.txt`. The page has the same file at `falcons/notes.txt`, and the AI reads that one first.
