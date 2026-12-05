const { ChannelType } = require('discord.js');
const GAME_ROLES = require('../config/gameRoles');
const { ROLES } = require('../config/layout');
const {
  TARGETS, ROLE_TARGETS, GAME_ALIASES, TEXT, VOICE, CATEGORY,
} = require('../config/targets');

// Lowercase, strip emojis / symbols / spaces / Arabic diacritics, unify Arabic letter variants.
const norm = (s) => String(s || '').toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/[^a-z0-9\u0621-\u064A]/g, '');

const compile = (patterns) => patterns.map((p) => {
  const exact = p.endsWith('$');
  return { exact, needle: norm(exact ? p.slice(0, -1) : p) };
});
const matches = (name, c) => (c.exact ? name === c.needle : name.includes(c.needle));

function typeOk(channel, type) {
  if (!channel) return false;
  if (type === TEXT) return channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildAnnouncement;
  if (type === VOICE) return channel.type === ChannelType.GuildVoice;
  if (type === CATEGORY) return channel.type === ChannelType.GuildCategory;
  return false;
}

/**
 * Finds the bot's channels among the EXISTING ones (by name). Nothing is created or edited.
 * Links that are still valid are kept (unless relink = true); dead links are dropped.
 */
function detectChannels(guild, current = {}, { relink = false } = {}) {
  const all = [...guild.channels.cache.values()]
    .filter((c) => typeOk(c, TEXT) || typeOk(c, VOICE) || typeOk(c, CATEGORY))
    .sort((a, b) => (a.rawPosition ?? 0) - (b.rawPosition ?? 0));

  const mapping = relink ? {} : { ...current };
  for (const [k, id] of Object.entries(mapping)) if (!guild.channels.cache.has(id)) delete mapping[k];

  const taken = new Set(Object.values(mapping));
  const linked = [];

  for (const t of TARGETS) {
    if (mapping[t.key]) continue;

    if (t.key === 'voiceCategory') {
      const creator = guild.channels.cache.get(mapping.voiceCreator);
      if (creator && creator.parentId && guild.channels.cache.has(creator.parentId)) {
        mapping.voiceCategory = creator.parentId;
        linked.push(t.key);
        continue;
      }
    }

    const excl = (t.exclude || []).map(norm);
    const pool = all.filter((c) => typeOk(c, t.type) && !taken.has(c.id)
      && !(c.topic && String(c.topic).startsWith('ticket:'))
      && !(t.key === 'ticketPanel' && mapping.ticketCategory && c.parentId === mapping.ticketCategory)
      && !excl.some((x) => norm(c.name).includes(x)));

    for (const p of compile(t.patterns)) {
      const hit = pool.find((c) => matches(norm(c.name), p));
      if (hit) {
        mapping[t.key] = hit.id;
        taken.add(hit.id);
        linked.push(t.key);
        break;
      }
    }
  }

  const missing = TARGETS.filter((t) => !mapping[t.key]).map((t) => t.key);
  return { channels: mapping, linked, missing };
}

/**
 * Staff / member / game roles: reuse existing roles (by name) and create ONLY the game roles that
 * do not exist yet. Staff/member roles are created only when createStaffRoles = true.
 */
async function resolveRoles({ guild, current = {}, relink = false, createStaffRoles = false }) {
  const me = guild.members.me;
  const pool = [...guild.roles.cache.values()]
    .filter((r) => r.id !== guild.id && !r.managed)
    .sort((a, b) => b.position - a.position);

  const roles = relink ? {} : { ...(current.roles || {}) };
  const gameRoles = relink ? {} : { ...(current.gameRoles || {}) };
  for (const m of [roles, gameRoles]) for (const [k, id] of Object.entries(m)) if (!guild.roles.cache.has(id)) delete m[k];

  const taken = new Set([...Object.values(roles), ...Object.values(gameRoles)]);
  const created = [];
  const linked = [];

  for (const t of ROLE_TARGETS) {
    if (roles[t.key]) continue;
    const excl = (t.exclude || []).map(norm);
    for (const p of compile(t.patterns)) {
      const hit = pool.find((r) => !taken.has(r.id) && matches(norm(r.name), p) && !excl.some((x) => norm(r.name).includes(x)));
      if (hit) { roles[t.key] = hit.id; taken.add(hit.id); linked.push(t.key); break; }
    }
    if (!roles[t.key] && createStaffRoles) {
      const def = ROLES.find((r) => r.key === t.key);
      const role = await guild.roles.create({
        name: def.name, color: def.color, hoist: def.hoist, permissions: def.permissions, reason: 'Arnouba setup (missing role)',
      });
      roles[t.key] = role.id; taken.add(role.id); created.push(def.name);
    }
  }

  let gameLinked = 0;
  for (const g of GAME_ROLES) {
    if (gameRoles[g.key]) { gameLinked += 1; continue; }
    const aliases = compile([...(GAME_ALIASES[g.key] || []), g.name]);
    let hit = null;
    for (const p of aliases) {
      hit = pool.find((r) => !taken.has(r.id) && matches(norm(r.name), p));
      if (hit) break;
    }
    if (hit) { gameRoles[g.key] = hit.id; taken.add(hit.id); gameLinked += 1; continue; }
    const role = await guild.roles.create({
      name: `${g.emoji} ${g.name}`, color: g.color, mentionable: true, permissions: [], reason: 'Arnouba setup (missing game role)',
    });
    gameRoles[g.key] = role.id; taken.add(role.id); created.push(role.name);
  }

  const warnings = [];
  if (me) {
    const above = Object.entries(gameRoles).filter(([, id]) => {
      const r = guild.roles.cache.get(id);
      return r && r.position >= me.roles.highest.position;
    }).length;
    if (above) warnings.push(`${above} game role(s) are above my role, so I cannot give them. Drag my role above them in Server Settings → Roles.`);
    const mr = guild.roles.cache.get(roles.member);
    if (mr && mr.position >= me.roles.highest.position) warnings.push('The Member role is above my role, so the auto-role on join will not work.');
  }

  return { roles, gameRoles, created, linked, gameLinked, warnings };
}

module.exports = { detectChannels, resolveRoles, typeOk, norm };
