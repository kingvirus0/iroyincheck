# ÌròyìnCheck — WhatsApp Fact-Check Bot

A standalone WhatsApp bot that fact-checks suspicious claims worldwide using a
free AI model (OpenRouter). Works in English, Pidgin, Yoruba, Hausa, and Igbo.

## Requirements

- Node.js 18+ (uses global `fetch`)
- A phone number you can scan a QR code with

## Setup

```bash
npm install
cp .env.example .env
# edit .env and set OPENROUTER_API_KEY (free: https://openrouter.ai/keys)
npm start
```

On first run a QR code is printed to the terminal. Scan it with
**WhatsApp > Linked Devices > Link a Device** on the phone you want to use as
the bot. The session is saved to `./session` so the bot stays logged in across
restarts.

## Commands (WhatsApp)

| Command | What it does |
| --- | --- |
| `!check <claim>` | Fact-check a claim, e.g. `!check garlic cures corona` |
| `!language <lang>` | Set language: `en`, `pidgin`, `yoruba`, `hausa`, `igbo` |
| `!trending` | Show trending misinformation categories |
| `!stats` | Show fact-check statistics |
| `!help` | Show help message |

**Reply to any message with "check"** to fact-check that specific message.

The bot only replies when you use a command or reply with "check" — it ignores
all other messages to save API tokens.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | Yes | Key from https://openrouter.ai/keys (free tier OK) |
| `OPENROUTER_MODEL` | No | Default: `nvidia/nemotron-3-super-120b-a12b:free` |
| `WHATSAPP_SESSION_DATA` | No | Session folder. Default: `./session` |

## Running with a process manager (recommended)

```bash
npm install -g pm2
pm2 start index.js --name iroyincheck-whatsapp
pm2 save
pm2 startup
```

## Notes

- The bot fetches article text from links you ask it to check (uses `cheerio`).
- Fact-check results include a source name and a link to a reputable fact-check
  page (Reuters, WHO, Snopes, Dubawa, etc.).
- Local hoax database lives in `data/hoaxes.json`.
