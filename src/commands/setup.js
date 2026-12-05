const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, InteractionContextType,
} = require('discord.js');
const theme = require('../config/theme');
const { TARGETS } = require('../config/targets');
const GuildConfig = require('../models/GuildConfig');
const TempVoice = require('../models/TempVoice');
const { detectChannels, resolveRoles } = require('../services/linker');
const { createMissing } = require('../services/serverBuilder');
const { postPanels } = require('../services/panels');
const { sendPanel } = require('../services/voiceRooms');
const { getConfig, saveConfig } = require('../utils/config');
const { fail, embed } = require('../utils/respond');

const running = new Set();

// Re-sends the control panel of every private room that is still alive.
async function refreshTempRooms(guild) {
  let count = 0;
  const rooms = await TempVoice.find({ guildId: guild.id });
  for (const room of rooms) {
    const channel = guild.channels.cache.get(room.channelId);
    if (!channel) { await TempVoice.deleteOne({ _id: room._id }); continue; }
    try { await sendPanel(channel, room); count += 1; } catch { /* ignore */ }
  }
  return count;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Link the bot to your EXISTING channels and re-post its panels. Deletes nothing.')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setContexts(InteractionContextType.Guild)
    .addBooleanOption((o) => o.setName('create_missing').setDescription('Also create ONLY the essential channels that were not found (default: no)'))
    .addBooleanOption((o) => o.setName('post_rules').setDescription('Also post the rules panel (default: no, so your own rules stay untouched)'))
    .addBooleanOption((o) => o.setName('relink').setDescription('Forget saved links and detect everything again (default: no)')),

  async execute(i, client) {
    const guild = i.guild;
    if (running.has(guild.id)) return fail(i, 'A setup is already running in this server.');
    running.add(guild.id);
    await i.deferReply({ flags: 64 });
    const progress = (text) => i.editReply({ embeds: [embed(theme.colors.gold, `🛠️ ${text}`)] }).catch(() => {});

    try {
      const createMissingOpt = i.options.getBoolean('create_missing') || false;
      const postRules = i.options.getBoolean('post_rules') || false;
      const relink = i.options.getBoolean('relink') || false;

      await progress('Reading your channels and roles...');
      await guild.roles.fetch();
      await guild.channels.fetch();
      const prev = (await GuildConfig.findOne({ guildId: guild.id }).lean()) || {};

      await progress('Linking roles (only missing game roles are created)...');
      const roleRes = await resolveRoles({ guild, current: prev, relink, createStaffRoles: createMissingOpt });

      await progress('Linking your existing channels...');
      const chRes = detectChannels(guild, prev.channels || {}, { relink });
      let created = [];
      if (createMissingOpt) {
        await progress('Creating the missing essential channels...');
        created = await createMissing({ guild, client, channels: chRes.channels, roles: roleRes.roles });
      }

      await saveConfig(guild.id, { channels: chRes.channels, roles: roleRes.roles, gameRoles: roleRes.gameRoles });
      const config = await getConfig(guild.id);

      await progress('Posting the panels...');
      const { posted, failed } = await postPanels(guild, client, config, postRules ? 'all' : 'setup');
      const rooms = await refreshTempRooms(guild);

      const lines = TARGETS.map((t) => (chRes.channels[t.key]
        ? `✅ **${t.label}** → <#${chRes.channels[t.key]}>`
        : `❌ **${t.label}** — not found`));

      const report = new EmbedBuilder()
        .setColor(chRes.missing.length ? theme.colors.warn : theme.colors.success)
        .setTitle('✅ Setup finished — nothing was deleted')
        .setDescription(lines.join('\n'))
        .setFooter({ text: theme.footer }).setTimestamp();

      const staffOk = roleRes.roles.management && roleRes.roles.staff;
      report.addFields({
        name: '🎭 Roles',
        value: [
          `Game roles: **${roleRes.gameLinked}** found, **${Object.keys(roleRes.gameRoles).length - roleRes.gameLinked}** created`,
          `Management: ${roleRes.roles.management ? `<@&${roleRes.roles.management}>` : '❌ not found'}`,
          `Staff: ${roleRes.roles.staff ? `<@&${roleRes.roles.staff}>` : '❌ not found'}`,
          `Member (auto-role): ${roleRes.roles.member ? `<@&${roleRes.roles.member}>` : '❌ not found'}`,
        ].join('\n'),
      });
      if (!staffOk) report.addFields({ name: '👥 Staff roles', value: 'Link yours with `/link role` so staff can see tickets and use private-room staff access.' });
      if (created.length) report.addFields({ name: '🆕 Created (were missing)', value: created.join(', ').slice(0, 1000) });
      report.addFields({
        name: '📋 Panels',
        value: [
          posted.length ? `Posted in ${posted.join(', ')}` : 'Nothing was posted (no panel channel linked yet).',
          failed.length ? `⚠️ Failed: ${failed.join(', ')}` : null,
          rooms ? `🎧 Control panel re-sent in **${rooms}** active private room(s).` : null,
        ].filter(Boolean).join('\n').slice(0, 1000),
      });
      if (roleRes.warnings.length) report.addFields({ name: '⚠️ Warnings', value: roleRes.warnings.join('\n').slice(0, 1000) });
      if (chRes.missing.length) {
        report.addFields({
          name: '👉 Fix the ❌ items',
          value: 'Use `/link channel` to point a function to any channel you already have (or run `/setup create_missing:true` to create only the missing ones). Run `/setup` again afterwards to re-post the panels.',
        });
      }
      report.addFields({ name: 'ℹ️ Tip', value: 'Slash commands only work in the channel linked to them (/lfg, /suggest, /panels, /announce). Remove a limit with `/link unlink`.' });

      await i.editReply({ embeds: [report] });
    } catch (err) {
      console.error('[setup] failed:', err);
      await i.editReply({ embeds: [embed(theme.colors.danger, `❌ Setup failed: ${err.message}`)] }).catch(() => {});
    } finally {
      running.delete(guild.id);
    }
  },
};
