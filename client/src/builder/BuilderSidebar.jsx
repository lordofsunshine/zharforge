import {
  ArrowLeft,
  BarChart3,
  ChevronDown,
  Hash,
  ListFilter,
  MessagesSquare,
  MousePointerClick,
  Plus,
  Settings,
  ShieldCheck,
  Smile,
  Terminal,
  TextCursorInput,
  UserMinus,
  UserPlus,
  Volume2
} from 'lucide-react';
import { Logo } from '../components/Logo.jsx';
import { TRIGGER_GROUPS, TRIGGER_OPTIONS } from './constants.js';
import { botAvatarUrl, triggerSummary } from '../lib/utils.js';

const TRIGGER_ICONS = {
  command: Terminal,
  keyword: Hash,
  welcome: UserPlus,
  leave: UserMinus,
  reaction: Smile,
  button: MousePointerClick,
  select: ListFilter,
  modal: TextCursorInput,
  role: ShieldCheck,
  thread: MessagesSquare,
  voice: Volume2
};

const TRIGGER_BY_TYPE = Object.fromEntries(TRIGGER_OPTIONS.map((option) => [option.type, option]));

export function BuilderSidebar({
  bot,
  draft,
  runtime,
  view,
  flowGroups,
  collapsedFlowGroups,
  toggleFlowGroup,
  setView,
  handleAddFlow,
  addMenuOpen,
  setAddMenuOpen,
  flowLimitReached,
  limits,
  logsOpen,
  setLogsOpen,
  hasErrorLogs,
  handleBack
}) {
  return (
      <aside className="builder-sidebar">
        <a
          href="/app"
          className="builder-brand"
          aria-label="Back to dashboard"
          onClick={(event) => {
            event.preventDefault();
            handleBack();
          }}
        >
          <Logo />
        </a>

        <button type="button" className="back-link" onClick={handleBack}>
          <ArrowLeft size={15} /> All bots
        </button>

        <div className="builder-bot-card">
          <div className="bot-avatar-wrap">
            <img className="avatar avatar-md" src={botAvatarUrl(bot, 96)} alt="" />
            <span className={`avatar-status avatar-status-${runtime.status}`} />
          </div>
          <div className="builder-bot-info">
            <strong title={draft.name}>{draft.name || 'Untitled bot'}</strong>
            <span>@{bot.botUsername}</span>
          </div>
        </div>

        <div className="builder-nav builder-nav-flows">
          <div className="sidebar-label">Commands</div>
          {draft.flows.length > 0 && (
            <div className="flow-list">
              {flowGroups.map((group) => {
                const GroupIcon = group.type === 'other' ? ListFilter : TRIGGER_ICONS[group.type] || Terminal;
                const collapsed = Boolean(collapsedFlowGroups[group.type]);
                return (
                  <div key={group.type} className={`flow-group${collapsed ? ' is-collapsed' : ''}`}>
                    <button
                      type="button"
                      className="flow-group-head"
                      onClick={() => toggleFlowGroup(group.type)}
                      aria-expanded={!collapsed}
                    >
                      <span className="flow-group-icon"><GroupIcon size={12} /></span>
                      <span className="flow-group-label">{group.label}</span>
                      <span className="flow-group-count">{group.flows.length}</span>
                      <ChevronDown size={13} className="flow-group-chevron" />
                    </button>
                    {!collapsed && (
                      <div className="flow-group-items">
                        {group.flows.map((flow) => {
                          const RowIcon = TRIGGER_ICONS[flow.trigger.type] || Terminal;
                          return (
                            <button
                              key={flow.id}
                              type="button"
                              title={flow.name || 'Untitled flow'}
                              className={`flow-item${view === flow.id ? ' active' : ''}${!flow.enabled ? ' is-disabled' : ''}`}
                              onClick={() => setView(flow.id)}
                            >
                              <span className="flow-item-icon"><RowIcon size={13} /></span>
                              <span className="flow-item-text">
                                <strong>{flow.name || 'Untitled flow'}</strong>
                              </span>
                              <span className="flow-item-badge">{triggerSummary(flow)}</span>
                              {!flow.enabled && <span className="flow-off">Off</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            className={`add-flow-btn${addMenuOpen ? ' open' : ''}`}
            onClick={() => setAddMenuOpen((value) => !value)}
            disabled={flowLimitReached}
            title={flowLimitReached ? `Limit: ${limits.maxFlowsPerBot} flows per bot` : undefined}
          >
            <Plus size={16} /> Add flow <ChevronDown size={15} className="add-flow-chevron" />
          </button>

          {addMenuOpen && (
            <div className="add-flow-menu">
              {TRIGGER_GROUPS.map((group) => (
                <div className="add-flow-group" key={group.id}>
                  <div className="add-flow-group-label">{group.label}</div>
                  {group.types.map((type) => {
                    const option = TRIGGER_BY_TYPE[type];
                    const Icon = TRIGGER_ICONS[type];
                    return (
                      <button key={type} type="button" className="add-flow-option" onClick={() => handleAddFlow(type)}>
                        <span className="add-flow-option-icon"><Icon size={15} /></span>
                        <span>
                          <strong>{option.label}</strong>
                          <small>{option.hint}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="builder-sidebar-fixed">
          <div className="nav-divider" />
          <div className="sidebar-label">Configuration</div>

          <div className="builder-nav">
            <button
              type="button"
              className={`flow-item settings-item${view === 'settings' ? ' active' : ''}`}
              onClick={() => setView('settings')}
            >
              <span className="flow-item-icon"><Settings size={15} /></span>
              <span className="flow-item-text">
                <strong>Bot settings</strong>
                <small>Presence, sync, token</small>
              </span>
            </button>

            <button
              type="button"
              className={`flow-item settings-item${view === 'analytics' ? ' active' : ''}`}
              onClick={() => setView('analytics')}
            >
              <span className="flow-item-icon"><BarChart3 size={15} /></span>
              <span className="flow-item-text">
                <strong>Analytics</strong>
                <small>Uptime, servers, latency</small>
              </span>
            </button>

            <div className="builder-sidebar-bottom">
              <button
                type="button"
                className={`sidebar-logs-btn${logsOpen ? ' active' : ''}`}
                onClick={() => setLogsOpen((value) => !value)}
                title="Toggle live logs"
                aria-expanded={logsOpen}
              >
                <Terminal size={16} />
                <span>Live logs</span>
                {runtime.logs.length > 0 && <span className="count-badge">{runtime.logs.length}</span>}
                {(runtime.error || hasErrorLogs) && <span className="logs-alert-dot" />}
              </button>
            </div>
          </div>
        </div>
      </aside>
  );
}
