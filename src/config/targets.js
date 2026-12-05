// Everything the bot needs to find in YOUR server. Each target is auto-detected by channel name
// (English + Arabic keywords) and can be linked by hand with /link.
// A pattern ending in "$" must match the whole (normalized) name, otherwise "contains" is used.
// Order matters: categories first, then the most specific channels, then the generic ones.
const TEXT = 'text';
const VOICE = 'voice';
const CATEGORY = 'category';

const TARGETS = [
  { key: 'ticketCategory', type: CATEGORY, label: 'Tickets category', hint: 'where new ticket channels are created',
    patterns: ['tickets$', 'ticket', 'تذاكر', 'تذكرة', 'تيكت', 'support'] },
  { key: 'staffCommands', type: TEXT, label: 'Staff commands', hint: '/panels and /announce only work here',
    patterns: ['staffcommands', 'staffcmd', 'staffbot', 'اوامر الادارة', 'اوامر المشرفين', 'اوامر الستاف'] },
  { key: 'botCommands', type: TEXT, label: 'Bot commands', hint: 'the bot guide is posted here',
    patterns: ['botcommands', 'botcmd', 'botchat', 'bots$', 'اوامر البوت', 'اوامر', 'commands'], exclude: ['staff', 'ادارة'] },
  { key: 'alerts', type: TEXT, label: 'Admin alerts', hint: '"Call Admins" requests from private rooms',
    patterns: ['adminalerts', 'staffalerts', 'alerts', 'تنبيهات', 'تنبيه'] },
  { key: 'logs', type: TEXT, label: 'Logs', hint: 'ticket transcripts',
    patterns: ['logs$', 'log$', 'logs', 'لوج', 'سجل'] },
  { key: 'gameRoles', type: TEXT, label: 'Game roles', hint: 'the game-role buttons panel',
    patterns: ['gameroles', 'selfroles', 'getroles', 'رتب الالعاب', 'رتب', 'roles$', 'roles'] },
  { key: 'ticketPanel', type: TEXT, label: 'Open ticket', hint: 'the ticket menu panel',
    patterns: ['openticket', 'createticket', 'ticket', 'تذكرة', 'تذاكر', 'تيكت', 'supportcenter'] },
  { key: 'rules', type: TEXT, label: 'Rules', hint: 'optional rules panel',
    patterns: ['rules', 'قوانين', 'قواعد'] },
  { key: 'welcome', type: TEXT, label: 'Welcome', hint: 'welcome message for new members',
    patterns: ['welcome', 'ترحيب', 'مرحبا', 'اهلا'] },
  { key: 'announcements', type: TEXT, label: 'Announcements', hint: 'where /announce posts',
    patterns: ['announcement', 'announce', 'اعلانات', 'اعلان', 'اخبار', 'news'] },
  { key: 'suggestions', type: TEXT, label: 'Suggestions', hint: '/suggest only works here',
    patterns: ['suggestion', 'suggest', 'اقتراحات', 'اقتراح', 'ideas'] },
  { key: 'lfg', type: TEXT, label: 'Looking for team', hint: '/lfg only works here',
    patterns: ['lookingforteam', 'lookingforgroup', 'lookingfor', 'lfg', 'teamup', 'ابحث عن فريق', 'البحث عن فريق', 'فريق', 'تجميع'] },
  { key: 'voiceCreator', type: VOICE, label: 'Create Room (voice)', hint: 'joining it creates a private temporary room',
    patterns: ['createroom', 'jointocreate', 'createvoice', 'createchannel', 'tempvoice', 'create', 'انشاء', 'انشئ', 'اصنع'] },
  { key: 'voiceCategory', type: CATEGORY, label: 'Private rooms category', hint: 'where temporary rooms are created (default: the category of Create Room)',
    patterns: ['privaterooms', 'privatevoice', 'tempvoice', 'temp', 'غرف خاصة', 'غرف مؤقتة'] },
];

const ROLE_TARGETS = [
  { key: 'management', label: 'Management role',
    patterns: ['management', 'manager', 'owner', 'founder', 'admin', 'ادارة', 'ادمن', 'مدير', 'مالك', 'مؤسس'] },
  { key: 'staff', label: 'Staff role',
    patterns: ['staff', 'moderator', 'mod$', 'mods$', 'support', 'طاقم', 'مشرف', 'اشراف', 'ستاف'] },
  { key: 'member', label: 'Member role (auto-given on join)',
    patterns: ['member$', 'members$', 'member', 'عضو', 'اعضاء', 'verified', 'مفعل'], exclude: ['staff', 'management'] },
];

const GAME_ALIASES = {
  fivem: ['fivem'], valorant: ['valorant', 'فالورانت'], fortnite: ['fortnite', 'فورتنايت'],
  cod: ['callofduty', 'warzone', 'cod$'], cs2: ['cs2', 'csgo', 'counterstrike', 'cs$'],
  minecraft: ['minecraft', 'ماينكرافت'], gta5: ['gta5', 'gtav', 'gta$', 'gta'], roblox: ['roblox', 'روبلوكس'],
  lol: ['leagueoflegends', 'lol$'], apex: ['apexlegends', 'apex'], rocketleague: ['rocketleague'],
  pubg: ['pubg', 'ببجي'], overwatch: ['overwatch'], r6: ['rainbowsix', 'siege', 'r6$', 'r6s$'],
  eafc: ['eafc', 'fifa', 'fc24$', 'fc25$', 'fc26$', 'fc$'], freefire: ['freefire', 'فري فاير'],
  amongus: ['amongus'], genshin: ['genshin'], mlbb: ['mobilelegends', 'mlbb'], fallguys: ['fallguys'],
};

module.exports = { TARGETS, ROLE_TARGETS, GAME_ALIASES, TEXT, VOICE, CATEGORY };
