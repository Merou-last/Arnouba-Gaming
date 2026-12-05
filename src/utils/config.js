const GuildConfig = require('../models/GuildConfig');

const cache = new Map();
const TTL_MS = 30_000;

async function getConfig(guildId) {
  const hit = cache.get(guildId);
  if (hit && hit.exp > Date.now()) return hit.value;
  const value = await GuildConfig.findOne({ guildId }).lean();
  cache.set(guildId, { value, exp: Date.now() + TTL_MS });
  return value;
}

function invalidateConfig(guildId) {
  cache.delete(guildId);
}

const chId = (config, key) => (config && config.channels ? config.channels[key] : undefined);
const roleId = (config, key) => (config && config.roles ? config.roles[key] : undefined);

// Replaces the three link maps at once (used by /setup).
async function saveConfig(guildId, { channels, roles, gameRoles }) {
  const doc = (await GuildConfig.findOne({ guildId })) || new GuildConfig({ guildId });
  doc.channels = channels;
  doc.roles = roles;
  doc.gameRoles = gameRoles;
  doc.setupAt = new Date();
  await doc.save();
  invalidateConfig(guildId);
}

// Changes single links (used by /link). value = null removes the link.
// patch example: { channels: { rules: '123' }, roles: { staff: null } }
async function patchConfig(guildId, patch) {
  const doc = (await GuildConfig.findOne({ guildId })) || new GuildConfig({ guildId });
  for (const section of ['channels', 'roles', 'gameRoles']) {
    for (const [key, value] of Object.entries(patch[section] || {})) {
      if (value === null || value === undefined) doc[section].delete(key);
      else doc[section].set(key, value);
    }
  }
  await doc.save();
  invalidateConfig(guildId);
}

module.exports = { getConfig, invalidateConfig, chId, roleId, saveConfig, patchConfig };
