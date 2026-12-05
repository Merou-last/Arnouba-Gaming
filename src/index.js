require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const { Client, GatewayIntentBits, Collection, Events } = require('discord.js');

for (const key of ['TOKEN', 'MONGODB_URI']) {
  if (!process.env[key]) {
    console.error(`❌ Missing ${key} in environment variables (.env).`);
    process.exit(1);
  }
}

// GuildMembers (privileged) is required for auto-role + welcome. MessageContent is NOT needed.
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

client.commands = new Collection();
for (const file of fs.readdirSync(path.join(__dirname, 'commands')).filter((f) => f.endsWith('.js'))) {
  const command = require(path.join(__dirname, 'commands', file));
  if (command.data && command.execute) client.commands.set(command.data.name, command);
}

for (const file of fs.readdirSync(path.join(__dirname, 'events')).filter((f) => f.endsWith('.js'))) {
  const event = require(path.join(__dirname, 'events', file));
  const run = (...args) => Promise.resolve(event.execute(...args, client)).catch((err) => console.error(`[event:${event.name}]`, err));
  if (event.once) client.once(event.name, run);
  else client.on(event.name, run);
}

// Diagnostics: these lines show in the Render logs and explain "bot offline / commands missing".
client.on(Events.Error, (e) => console.error('[client error]', e));
client.on(Events.Warn, (m) => console.warn('[client warn]', m));
client.on(Events.ShardDisconnect, (ev, id) => console.warn(`[shard ${id}] disconnected (code ${ev && ev.code})`));
let debugBudget = 40;
client.on(Events.Debug, (m) => {
  if (debugBudget <= 0 || !/Shard|Gateway|Identif|Hello|Session|Connect|Ready/i.test(m)) return;
  debugBudget -= 1;
  console.log('[debug]', String(m).split(process.env.TOKEN).join('***').slice(0, 200));
});

// Tells you in one line WHY login would hang: bad token, blocked IP, or no network.
async function preflight() {
  console.log(`ℹ️ Node ${process.version}`);
  try {
    const res = await fetch('https://discord.com/api/v10/users/@me', {
      headers: { Authorization: `Bot ${process.env.TOKEN}` },
      signal: AbortSignal.timeout(10_000),
    });
    const text = await res.text();
    if (res.status === 200) {
      console.log(`✅ Discord reachable and TOKEN valid (bot: ${JSON.parse(text).username})`);
    } else if (res.status === 401) {
      console.error('❌ Discord says the TOKEN is INVALID (401). Reset it in Developer Portal → Bot and paste the new one in Render.');
    } else if (res.status === 429 || /cloudflare|1015|banned/i.test(text)) {
      console.error(`❌ Discord/Cloudflare is blocking this host's IP (status ${res.status}). Redeploy to get another IP or change host.`);
    } else {
      console.error(`❌ Unexpected Discord response ${res.status}: ${text.slice(0, 200)}`);
    }
  } catch (e) {
    console.error('❌ Could not reach discord.com from this host:', e.message);
  }
}

const loginWatchdog = setTimeout(() => {
  console.error('⚠️ Not logged in to Discord after 45s. Check: TOKEN is the Bot token, Node version is 20/22, Server Members Intent is ON.');
}, 45_000);
client.once(Events.ClientReady, () => clearTimeout(loginWatchdog));

process.on('unhandledRejection', (err) => console.error('[unhandledRejection]', err));
process.on('uncaughtException', (err) => console.error('[uncaughtException]', err));

// Keep-alive endpoint (Render)
const app = express();
app.get('/', (req, res) => res.send('Arnouba Gaming Bot is Alive 🐰'));
app.listen(process.env.PORT || 3000, () => console.log(`🌐 Keep-Alive server on port ${process.env.PORT || 3000}`));

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15_000 });
    console.log('✅ Connected to MongoDB');
    await preflight();
    await client.login(process.env.TOKEN);
  } catch (err) {
    console.error('❌ Startup error:', err);
    process.exit(1);
  }
})();
