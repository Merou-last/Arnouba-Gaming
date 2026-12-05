const { ChannelType, PermissionFlagsBits: P } = require('discord.js');
const { buildLayout } = require('../config/layout');
const { TARGETS } = require('../config/targets');

const READ = [P.ViewChannel, P.ReadMessageHistory];
const BOT_ALLOW = [
  P.ViewChannel, P.SendMessages, P.EmbedLinks, P.AttachFiles, P.ReadMessageHistory,
  P.ManageMessages, P.ManageChannels, P.ManageRoles, P.MoveMembers, P.Connect,
];

function overwritesFor(access, ctx) {
  const { guild, botId, staffIds } = ctx;
  const everyone = guild.roles.everyone.id;
  const bot = { id: botId, allow: BOT_ALLOW };
  switch (access) {
    case 'readonly':
      return [
        { id: everyone, allow: READ, deny: [P.SendMessages, P.SendMessagesInThreads, P.CreatePublicThreads, P.CreatePrivateThreads, P.AddReactions] },
        ...staffIds.map((id) => ({ id, allow: [P.SendMessages, P.AddReactions] })),
        bot,
      ];
    case 'staff':
      return [{ id: everyone, deny: [P.ViewChannel] }, ...staffIds.map((id) => ({ id, allow: [...READ, P.SendMessages] })), bot];
    default:
      return [];
  }
}

/**
 * OPTIONAL (/setup create_missing:true): creates ONLY the essential channels that could not be found.
 * Existing channels are never touched. `channels` is mutated with the new ids.
 */
async function createMissing({ guild, client, channels, roles }) {
  const needed = new Set(TARGETS.map((t) => t.key));
  const ctx = { guild, botId: client.user.id, staffIds: [roles.management, roles.staff].filter(Boolean) };
  const created = [];

  for (const cat of buildLayout([])) {
    const missing = cat.channels.filter((ch) => needed.has(ch.key) && !channels[ch.key]);
    const needsCategory = missing.length > 0 || (cat.key === 'ticketCategory' && !channels.ticketCategory);
    if (!needsCategory) continue;

    let categoryId = channels[cat.key];
    if (!categoryId || !guild.channels.cache.has(categoryId)) {
      const c = await guild.channels.create({
        name: cat.name, type: ChannelType.GuildCategory, permissionOverwrites: overwritesFor(cat.access, ctx), reason: 'Arnouba setup (missing)',
      });
      categoryId = c.id;
      channels[cat.key] = c.id;
      created.push(cat.name);
    }

    for (const ch of missing) {
      const base = { name: ch.name, parent: categoryId, permissionOverwrites: overwritesFor(ch.access || cat.access, ctx), reason: 'Arnouba setup (missing)' };
      const c = await guild.channels.create(ch.type === 'voice'
        ? { ...base, type: ChannelType.GuildVoice }
        : { ...base, type: ChannelType.GuildText, topic: ch.topic });
      channels[ch.key] = c.id;
      created.push(ch.name);
    }
  }
  return created;
}

module.exports = { createMissing, overwritesFor };
