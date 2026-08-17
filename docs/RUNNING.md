# ÌròyìnCheck — How to Run Everything

This guide covers setup, config, running, and testing all three bots (WhatsApp, Telegram, Discord).

## 1. Prerequisites

- **Node.js v18+** (tested on v24)
- Dependencies installed: `npm install`

## 2. Environment Variables

Copy `.env.example` to `.env` and fill in values:

| Variable | Required? | Notes |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | Yes (Telegram) | Get from [@BotFather](https://t.me/BotFather) |
| `DISCORD_BOT_TOKEN` | Yes (Discord) | Developer Portal → app → Bot → Reset Token |
| `DISCORD_PUBLIC_KEY` | Optional | Portal → General Information → Public Key |
| `WHATSAPP_SESSION_DATA` | No | Defaults to `./session` |
| `OPENROUTER_API_KEY` | Optional | For AI fact-checking of claims not in local DB |
| `OPENROUTER_MODEL` | No | Model to use (default: `nvidia/nemotron-3-super-120b-a12b:free`, free tier) |
| `FACT_CHECK_ENDPOINT` | Optional | Alternative fact-check API endpoint |
| `PORT` | No | Defaults to 3000 |
| `ANALYTICS_ENABLED` | No | `true`/`false` |

**Discord intents (IMPORTANT):** In the Developer Portal → your app → **Bot → Privileged Gateway Intents**, enable **MESSAGE CONTENT INTENT**. Without it the bot cannot read chat messages and will crash on startup with `Used disallowed intents`.

## 3. Running

```bash
cd ~/Iroyin/iroyincheck
npm start            # runs `node index.js`
```

All three bots start together. To run in the background:

```bash
nohup node index.js > /tmp/iroyin_bot.log 2>&1 &
```

To stop: `kill <pid>` or `pkill -f "node index.js"`.

## 4. First-Time Setup per Platform

### WhatsApp
- On first run, a **QR code is printed to the terminal**.
- Open WhatsApp on your phone → Settings → Linked Devices → Link a Device → scan the QR.
- Session is saved in `./session/` so you won't need to rescan next time.

### Telegram
- The bot starts polling automatically once `TELEGRAM_BOT_TOKEN` is set.
- Works in private chats, groups, and channels.

### Discord
- Invite the bot to your server: Developer Portal → OAuth2 → URL Generator → select `bot` scope → needed permissions (Send Messages, Read Messages) → copy URL → open in browser.
- The bot logs in automatically.

## 5. Commands

### WhatsApp
- `!check [claim]` or `!factcheck [claim]` – check a specific claim
- `!language [en|pidgin|yoruba|hausa|igbo]` – set language for this chat
- `!trending`, `!stats`, `!help` – live commands
- **Reply to any message with `check`** to fact-check the quoted message
- Automatically fact-checks suspicious forwarded claims (keywords like `viral`, `forward`, `cure`, `scam`, `free`, `lottery`, etc.)
- Runs OCR on forwarded **images** and fact-checks the text inside them
- Any message containing a link gets the article fetched and verified

### Telegram
- `/start` – welcome message
- `/factcheck [claim]` – check a specific claim
- `/language [en|pidgin|yoruba|hausa|igbo]` – set preferred language
- `/trending` – trending misinformation categories (live analytics)
- `/report [claim]` – submit a new hoax for review
- `/stats` – fact-check statistics
- Tag the bot (@Iroyin_bot) on any message → it fact-checks it
- Paste a link → it verifies the article

### Discord
- `!factcheck [claim]` – check a specific claim
- `!language [en|pidgin|yoruba|hausa|igbo]` – set server language
- `!trending` – trending misinformation categories
- `!source [hoax_id]` – view source details for a hoax
- `!stats` – statistics
- `!invite` – get a link to add the bot to other servers
- `!help` – list of commands
- **Tag/mention the bot on any message** (`@Iroyin check <claim>`) → it replies with a verdict
- Paste a link → it verifies the article

### Worldwide
- Default language is **English**; the bot detects Yoruba/Hausa/Igbo and replies in them when present
- Fact-checking is not limited to Nigeria — the AI verifies claims from anywhere in the world
- Local hoax DB includes global misinformation (scams, health myths, conspiracy theories, disasters, deepfakes, etc.)

## 6. How Fact-Checking Works

1. If the message contains a **link/URL**, the bot fetches the article and sends its content to the AI for verification.
2. Keywords are extracted from the claim.
3. **Cache** is checked first (responses cached for 1 hour).
4. **Local database** (`data/hoaxes.json`) is searched.
5. If no local match, it calls **OpenRouter AI** (free model by default — no credits needed).
6. If the AI is unavailable, it tries `FACT_CHECK_ENDPOINT`.
7. Otherwise falls back to an `UNVERIFIED` response.

## 7. Useful Files

## 7. Useful Files

```
index.js                        # entry point (starts all 3 bots)
src/bots/whatsappBot.js         # WhatsApp (Baileys)
src/bots/telegramBot.js         # Telegram (node-telegram-bot-api)
src/bots/discordBot.js          # Discord (discord.js)
src/core/factCheckEngine.js     # core fact-check logic
src/core/hoaxDatabase.js        # hoax DB access + stats
src/core/languageDetector.js    # pidgin/yoruba/hausa/igbo detection
src/services/externalAPIService.js  # OpenRouter (free model) + endpoint fallback
src/services/ocrService.js      # image OCR (tesseract.js)
src/services/linkService.js     # fetch blog/article content for URL verification
src/services/cacheService.js    # 1h response cache
src/services/analyticsService.js# check/trending analytics
data/hoaxes.json                # local hoax database
```

## 8. Known Issues

- **Telegram polling `EFATAL: fetch failed`** — happens in sandboxed/restricted networks where Node can't reach `api.telegram.org`. On a normal network it works.
- **Free OpenRouter model rate limits (HTTP 429)** — free-tier models are rate-limited; the bot logs a warning and falls back gracefully. If you want more capacity, set `OPENROUTER_MODEL` to a paid model and add credits at https://openrouter.ai/settings/credits.
