# ÌròyìnCheck

**AI fact-checking bot for Nigerian communities** — stops misinformation in its tracks across **WhatsApp, Telegram, and Discord**, answering in the languages people actually speak: **Pidgin, Yoruba, Hausa, and Igbo**.

`ìròyìn` (Yoruba: *news*) + `check`. Built for the messaging apps where fake news spreads fastest.

---

## Why

Forwarded "viral" messages and voice notes are how misinformation moves through Nigerian WhatsApp groups, Telegram channels, and Discord servers — usually in local languages that global fact-checkers don't cover. ÌròyìnCheck meets people where they already talk: it detects suspicious claims in a chat and fact-checks them *in-thread*, with explanations in the user's own language.

## What it does

| Platform | How it works |
|---|---|
| **WhatsApp** | Scans chat messages for claim-like patterns (words like *forward*, *viral*, *apparently*), replies in-thread with a verdict + local-language explanation. Baileys-based, auto-reconnect. |
| **Telegram** | `/factcheck <claim>`, `/trending`, `/report`, language selection per chat, auto-checks suspicious messages. |
| **Discord** | `!factcheck`, `!trending`, `!source`, `!stats`, server-wide language preference. |

**Core engine (`src/core/`)**
- `factCheckEngine.js` — keyword + context claim matching against a curated hoax database
- `hoaxDatabase.js` — 50+ verified Nigerian misconceptions with `TRUE / FALSE / UNVERIFIED / MISLEADING` verdicts
- `languageDetector.js` — detects Pidgin / Yoruba / Hausa / Igbo from message content
- `responseFormatter.js` — local-language explanations, per-platform formatting

**Graceful degradation** — when external fact-check APIs are unreachable, the local database keeps answering, so the bot never silently goes quiet.

## Repo layout

```
iroyincheck/                 # multi-platform bot (WhatsApp + Telegram + Discord)
├── src/
│   ├── core/                # platform-agnostic fact-checking engine
│   ├── bots/                # whatsappBot, telegramBot, discordBot
│   ├── services/            # OCR, cache, analytics, external APIs
│   └── config.js
├── data/hoaxes.json         # master hoax database (50+ entries)
├── tests/                   # engine unit tests
└── docs/

iroyincheck-whatsapp/        # standalone WhatsApp-only bot (OpenRouter AI)
└── src/                     # same engine, single-platform focus
```

## Quick start

```bash
npm install
cp .env.example .env        # fill in your bot tokens
npm start                   # WhatsApp prints a QR code on first run
```

| Variable | Purpose |
|---|---|
| `TELEGRAM_BOT_TOKEN` | from [@BotFather](https://t.me/BotFather) |
| `DISCORD_BOT_TOKEN` | from Discord Developer Portal |
| `WHATSAPP_SESSION_DATA` | path for Baileys session (default `./session`) |
| `OPENROUTER_API_KEY` | optional — free AI model for deeper fact-checking |

## Commands

```
Telegram:  /factcheck <claim> | /language <lang> | /trending | /report <claim>
Discord:   !factcheck <claim> | !language <lang> | !trending | !source <id> | !stats | !help
WhatsApp:  !check <claim>     | !language <lang> | !trending | !stats | !help
           reply "check" to any message to fact-check it
```

## Hoax database format

```json
{
  "id": "h001",
  "keywords": ["garlic", "cures", "corona"],
  "category": "health",
  "verdict": "FALSE",
  "explanations": {
    "pidgin": "Na lie. ...",
    "yoruba": "Èké ni. ...",
    "hausa": "Ba gaskiya ba ne. ...",
    "igbo": "Ụgha ka ọ bụ. ..."
  },
  "source": "Dubawa",
  "confidence": 0.9
}
```

## Roadmap (phase 2)

- Image OCR for forwarded screenshots
- Regional + local misinformation trends
- AI embeddings for semantic claim matching (beyond keywords)
- Integration with Dubawa / AFP / ICIR APIs

## Built with

Node.js · Baileys · node-telegram-bot-api · discord.js

---

*Made with ❤️ for Nigerian WhatsApp, Telegram, and Discord users.*
