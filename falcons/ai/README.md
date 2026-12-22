# AI helper for the UBFalcons 3D car page

This small program sits between the page and Claude. It keeps the API key secret, counts the questions and lets only our page ask.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/talalabughazaleh186/talalabughazaleh186.github.io/tree/main/falcons/ai)

1. Make an API key at https://platform.claude.com/keys/api-keys (name it "falcons page") and set a monthly spend limit there.
2. Press the button above. Log in to Cloudflare (free) and connect GitHub when it asks.
3. Paste the API key in the box ANTHROPIC_API_KEY and press Deploy.
4. Copy the address that ends in workers.dev and put it in `falcons/config.json`, like this: `{ "ai": "https://falcons-ask.YOURNAME.workers.dev" }`

The key must only be typed in Cloudflare. Never put it in a file on GitHub.

Limits are in `wrangler.jsonc`: 8 questions a minute and 80 a day for one person, 1500 a day for everyone.
What the AI knows is in `src/notes.txt`. The page has the same file at `falcons/notes.txt`, and the AI reads that one first, so new facts work without a new deploy.
