const {
  SlashCommandBuilder, PermissionFlagsBits, InteractionContextType, ChannelType, EmbedBuilder,
} = require('discord.js');
const theme = require('../config/theme');
const GAME_ROLES = require('../config/gameRoles');
const { TARGETS, ROLE_TARGETS, TEXT, VOICE, CATEGORY } = require('../config/targets');
const { typeOk } = require('../services/linker');
const { postPanels } = require('../services/panels');
const { getConfig, patchConfig, chId, roleId } = require('../utils/config');
const { ok, fail, reply } = require('../utils/respond');

const TYPE_NAME = { [TEXT]: 'a text channel', [VOICE]: 'a voice channel', [CATEGORY]: 'a category' };
const AUTO_PANEL = { gameRoles: 'gameRoles', ticketPanel: 'tickets', botCommands: 'guide' };

const functionOption = (o) => o.setName('function').setDescription('What this channel is used for').setRequired(true)
  .addChoices(...TARGETS.map((t) => ({ name: t.label, value: t.key })));

module.exports = {
  data: new SlashCommandBuilder()
    .setName('link')
    .setDescription('Point the bot to your own channels and roles')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .setContexts(InteractionContextType.Guild)
    .addSubcommand((s) => s.setName('channel').setDescription('Link a bot function to an existing channel')
      .addStringOption(functionOption)
      .addChannelOption((o) => o.setName('channel').setDescription('The channel (or category)').setRequired(true)
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice, ChannelType.GuildCategory)))
    .addSubcommand((s) => s.setName('role').setDescription('Link the staff / management / member role')
      .addStringOption((o) => o.setName('function').setDescription('Which role').setRequired(true)
        .addChoices(...ROLE_TARGETS.map((t) => ({ name: t.label, value: t.key }))))
      .addRoleOption((o) => o.setName('role').setDescription('Your existing role').setRequired(true)))
    .addSubcommand((s) => s.setName('game').setDescription('Link a game to one of your existing roles')
      .addStringOption((o) => o.setName('game').setDescription('The game').setRequired(true)
        .addChoices(...GAME_ROLES.map((g) => ({ name: g.name, value: g.key }))))
      .addRoleOption((o) => o.setName('role').setDescription('Your existing role').setRequired(true)))
    .addSubcommand((s) => s.setName('unlink').setDescription('Remove a channel link (also removes that command\'s channel limit)')
      .addStringOption(functionOption))
    .addSubcommand((s) => s.setName('status').setDescription('Show everything the bot is linked to')),

  async execute(i, client) {
    const sub = i.options.getSubcommand();
    const guildId = i.guild.id;

    if (sub === 'channel') {
      const target = TARGETS.find((t) => t.key === i.options.getString('function', true));
      const channel = i.options.getChannel('channel', true);
      if (!typeOk(channel, target.type)) return fail(i, `**${target.label}** needs ${TYPE_NAME[target.type]}.`);
      const patch = { channels: { [target.key]: channel.id } };
      const extra = [];
      if (target.key === 'voiceCreator' && channel.parentId) {
        const cfg = await getConfig(guildId);
        if (!chId(cfg, 'voiceCategory')) { patch.channels.voiceCategory = channel.parentId; extra.push('private rooms will be created in the same category'); }
      }
      await patchConfig(guildId, patch);

      let note = '';
      const panel = AUTO_PANEL[target.key];
      if (panel) {
        await i.deferReply({ flags: 64 });
        const { failed } = await postPanels(i.guild, client, await getConfig(guildId), panel);
        note = failed.length ? ` ⚠️ I could not post the panel: ${failed.join(', ')}` : ' The panel was posted there.';
        return i.editReply(`✅ **${target.label}** → ${channel}${extra.length ? ` (${extra.join('; ')})` : ''}.${note}`);
      }
      return ok(i, `**${target.label}** → ${channel}${extra.length ? ` (${extra.join('; ')})` : ''}.`);
    }

    if (sub === 'role') {
      const target = ROLE_TARGETS.find((t) => t.key === i.options.getString('function', true));
      const role = i.options.getRole('role', true);
      if (role.id === i.guild.id || role.managed) return fail(i, 'Choose a normal role (not @everyone and not a bot role).');
      await patchConfig(guildId, { roles: { [target.key]: role.id } });
      return ok(i, `**${target.label}** → ${role}.`);
    }

    if (sub === 'game') {
      const game = GAME_ROLES.find((g) => g.key === i.options.getString('game', true));
      const role = i.options.getRole('role', true);
      if (role.id === i.guild.id || role.managed) return fail(i, 'Choose a normal role (not @everyone and not a bot role).');
      await patchConfig(guildId, { gameRoles: { [game.key]: role.id } });
      return ok(i, `${game.emoji} **${game.name}** → ${role}. The button uses it immediately.`);
    }

    if (sub === 'unlink') {
      const target = TARGETS.find((t) => t.key === i.options.getString('function', true));
      await patchConfig(guildId, { channels: { [target.key]: null } });
      return ok(i, `**${target.label}** is no longer linked.`);
    }

    // status
    const config = await getConfig(guildId);
    const lines = TARGETS.map((t) => (chId(config, t.key) ? `✅ **${t.label}** → <#${chId(config, t.key)}>` : `❌ **${t.label}** — not linked`));
    const roleLines = ROLE_TARGETS.map((t) => (roleId(config, t.key) ? `✅ **${t.label}** → <@&${roleId(config, t.key)}>` : `❌ **${t.label}** — not linked`));
    const games = GAME_ROLES.filter((g) => config && config.gameRoles && config.gameRoles[g.key]).length;
    return reply(i, {
      embeds: [new EmbedBuilder().setColor(theme.colors.gold).setTitle('🔗 Current links')
        .setDescription(`${lines.join('\n')}\n\n${roleLines.join('\n')}\n\n🎭 Game roles linked: **${games}/${GAME_ROLES.length}**`)
        .setFooter({ text: theme.footer })],
    });
  },
};
