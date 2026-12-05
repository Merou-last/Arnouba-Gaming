const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { postPanels } = require('../services/panels');
const { getConfig } = require('../utils/config');
const { fail } = require('../utils/respond');

module.exports = {
  channelKey: 'staffCommands',
  data: new SlashCommandBuilder()
    .setName('panels')
    .setDescription('Re-post the bot panels in their channels')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setContexts(InteractionContextType.Guild)
    .addStringOption((o) => o.setName('panel').setDescription('Which panel (default: all)').addChoices(
      { name: 'All panels (including rules)', value: 'all' },
      { name: 'Rules', value: 'rules' },
      { name: 'Game roles', value: 'gameRoles' },
      { name: 'Tickets', value: 'tickets' },
      { name: 'Bot guide', value: 'guide' },
    )),

  async execute(i, client) {
    const config = await getConfig(i.guild.id);
    if (!config) return fail(i, 'Run /setup first.');
    await i.deferReply({ flags: 64 });
    const { posted, failed, missing } = await postPanels(i.guild, client, config, i.options.getString('panel') || 'all');
    const lines = [];
    if (posted.length) lines.push(`✅ Panels posted in: ${posted.join(', ')}`);
    if (failed.length) lines.push(`⚠️ Could not post in: ${failed.join(', ')}\nCheck that I can view, send messages and embed links there.`);
    if (missing.length) lines.push(`❌ No channel linked for: ${missing.join(', ')}. Use /link channel or /setup.`);
    return i.editReply(lines.join('\n') || '❌ Nothing to post.');
  },
};
