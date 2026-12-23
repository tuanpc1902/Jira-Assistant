import { assistantToolGroups, assistantToolLabel, type AssistantTool } from './assistantTools';
import { language, tr, translate } from './i18n';
import { fmt, type Issue } from './model';
import { focusTicket, rankCommands, type PaletteCommand } from './paletteCommands';
import { parseQuickLog } from './quickLog';

export type WorkCommand = PaletteCommand & { run: () => void };
type Ticket = Pick<Issue, 'key' | 'title'>;
/** What the app shell can do. Commands that make no sense right now are left out by passing undefined. */
export type WorkActions = {
  /** Names of the screens by tab number, in the order they are listed. */
  screens: { tab: number; name: string }[];
  /** Tickets that are already loaded, the most useful first. */
  tickets: Ticket[];
  drafts: number;
  timer?: { running: boolean; toggle: () => void; stop: () => void };
  go: (tab: number) => void;
  /** Undefined without a Jira connection. */
  openTicket?: (key: string) => void;
  searchJira?: (query: string) => void;
  sync?: () => void;
  logTime: (ticket?: Ticket) => void;
  quickLog: (line?: string) => void;
  startTimer: (ticket?: Ticket) => void;
  reviewDrafts: () => void;
  openTool: (tool: AssistantTool, ticket?: string) => void;
  darkTheme: boolean;
  switchTheme: () => void;
  switchLanguage: () => void;
  aiConnection: () => void;
  jiraAccount: () => void;
  guide: () => void;
};

// The name in the other language finds the command too.
const otherName = (key: string) => translate(language === 'vi' ? 'en' : 'vi', key);
const named = (id: string, group: string, key: string, run: () => void): WorkCommand => ({ id, group, label: tr(key), keywords: otherName(key), run });
const forTicket = (action: string, ticket: Ticket, run: () => void): WorkCommand => ({
  id: `${action}-${ticket.key}`, group: 'ticket', label: tr(`palette:${action}`).replace('{key}', ticket.key), detail: ticket.title,
  keywords: otherName(`palette:${action}`), run,
});

export function workCommands(query: string, actions: WorkActions): WorkCommand[] {
  const { timer, openTicket, searchJira, sync } = actions;
  const [line] = parseQuickLog(query);
  if (line && !line.error) return [{
    id: 'quick-line', group: 'action', label: tr('palette:quickLine'), detail: [line.key, fmt(line.seconds), line.note].filter(Boolean).join(' '),
    run: () => actions.quickLog(query.trim()),
  }];

  const focus = focusTicket(query, actions.tickets);
  // A key that is not loaded can be opened, but logging time needs its title from Jira first.
  const known = focus?.title ? focus : null;
  const ticketCommands = [
    ...focus && openTicket ? [forTicket('openTicket', focus, () => openTicket(focus.key))] : [],
    ...known ? [forTicket('logTicket', known, () => actions.logTime(known))] : [],
    ...known && !timer ? [forTicket('startTicket', known, () => actions.startTimer(known))] : [],
    ...focus && openTicket ? [forTicket('askTicket', focus, () => actions.openTool('ticket-question', focus.key))] : [],
  ];
  const otherTickets = !openTicket ? [] : actions.tickets.filter((ticket) => ticket.key !== focus?.key)
    .map((ticket): WorkCommand => ({ id: ticket.key, group: 'ticket', label: ticket.key, detail: ticket.title, run: () => openTicket(ticket.key) }));
  const general = [
    named('log', 'action', 'worklog:add', () => actions.logTime()),
    named('quick', 'action', 'quickLog:title', () => actions.quickLog()),
    ...timer ? [
      named('timer-toggle', 'action', timer.running ? 'palette:pauseTimer' : 'palette:resumeTimer', timer.toggle),
      named('timer-stop', 'action', 'palette:stopTimer', timer.stop),
    ] : [named('timer-start', 'action', 'palette:startTimer', () => actions.startTimer())],
    ...actions.drafts ? [{ ...named('drafts', 'action', 'palette:reviewDrafts', actions.reviewDrafts), label: tr('palette:reviewDrafts').replace('{count}', String(actions.drafts)) }] : [],
    ...sync ? [named('sync', 'action', 'connect:sync', sync)] : [],
  ];
  const screens = actions.screens.map(({ tab, name }): WorkCommand => ({ id: `screen-${tab}`, group: 'screen', label: name, run: () => actions.go(tab) }));
  const tools = assistantToolGroups.flatMap((group) => group.tools).map((tool) => named(`ai-${tool}`, 'ai', assistantToolLabel(tool), () => actions.openTool(tool)));
  const setup = [
    named('theme', 'setup', actions.darkTheme ? 'dashboard:themeLight' : 'dashboard:themeDark', actions.switchTheme),
    named('language', 'setup', 'dashboard:switchLanguage', actions.switchLanguage),
    named('ai-connection', 'setup', 'aiProvider:title', actions.aiConnection),
    named('jira-account', 'setup', 'connect:account', actions.jiraAccount),
    named('guide', 'setup', 'guide:open', actions.guide),
  ];
  if (!query.trim()) return [...general, ...otherTickets.slice(0, 5), ...screens, ...tools, ...setup];

  const found = rankCommands([...ticketCommands, ...otherTickets, ...general, ...screens, ...tools, ...setup], query);
  // Loaded tickets are only a sample, so the way to the rest stays visible at the end.
  let tickets = 0;
  return [
    ...found.filter((command) => command.group !== 'ticket' || ++tickets <= 8),
    ...searchJira ? [{ id: 'search', group: 'search', label: tr('palette:searchJira').replace('{query}', () => query.trim()), run: () => searchJira(query.trim()) }] : [],
  ];
}
