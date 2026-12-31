import { Link, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Feather,
  Hash,
  MessageSquareText,
  Paperclip,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Workflow,
  Zap
} from 'lucide-react';
import { Logo } from '../components/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const AUTH_ERRORS = {
  cancelled: 'Discord sign-in was cancelled. You can try again whenever you are ready.',
  state_mismatch: 'Your sign-in session expired. Please start the Discord sign-in again.',
  oauth_failed: 'We could not complete Discord sign-in. Please try again in a moment.',
  oauth_not_configured: 'Discord sign-in is not configured on this server yet.',
  login_required: 'Sign in with Discord to open your dashboard.',
  access_denied: 'This Discord account is not allowed to use this Zharforge host.'
};

const FEATURES = [
  {
    icon: Workflow,
    title: 'Visual Discord bot builder',
    text: 'Start a flow, choose a trigger, and add the actions it should run. Slash commands, keyword replies, and welcome messages are built from the same few pieces, so you can edit a reply or add a step without writing code.',
    wide: true,
    visual: 'flow'
  },
  {
    icon: Sparkles,
    title: 'Slash commands and auto-replies',
    text: 'Answer slash commands with text or an embed, and reply automatically when a message contains a keyword you choose.'
  },
  {
    icon: Paperclip,
    title: 'Rich messages with embeds and files',
    text: 'Add embeds with color, fields, and images. Attach screenshots, audio, video, or documents from your computer.'
  },
  {
    icon: Play,
    title: 'Start and stop with one click',
    text: 'Press Start to put your bot online in Discord and Stop to take it offline. You do not need to rent a server or keep your own computer running.'
  },
  {
    icon: ShieldCheck,
    title: 'Your bot token stays private',
    text: 'Your bot token is never shown back in the browser. Only your Discord account can open, edit, or start your bots.'
  },
  {
    icon: Feather,
    title: 'Hosting included and automatic restart',
    text: 'Bots run on Zharforge, so closing your laptop does not take them offline. After a restart, running bots are brought back one at a time.',
    wide: true,
    visual: 'status'
  }
];

const STEPS = [
  {
    number: '01',
    title: 'Sign in with Discord',
    text: 'Use your Discord account to sign in. There is no separate password to create and no email to confirm.'
  },
  {
    number: '02',
    title: 'Add your bot token',
    text: 'Copy the token from the Discord Developer Portal and paste it in. Zharforge checks the token with Discord before saving it.'
  },
  {
    number: '03',
    title: 'Build commands and go live',
    text: 'Create flows in the visual builder, press Start, and try your commands in your server. The logs and analytics tabs show what ran and how the bot is doing.'
  }
];

function DiscordIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.058a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.291.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.029ZM8.02 15.331c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
    </svg>
  );
}

function HeroVisual() {
  return (
    <div className="hero-visual" aria-hidden="true">
      <div className="mock-window">
        <div className="mock-top">
          <span className="mock-dots"><i /><i /><i /></span>
          <span className="mock-title">Hello command</span>
          <span className="mock-live"><span /> Running</span>
        </div>
        <div className="mock-body">
          <div className="mock-side">
            <div className="mock-side-label">Builder</div>
            <div className="mock-flow active"><MessageSquareText size={14} /> Hello command</div>
            <div className="mock-flow"><Hash size={14} /> Keyword reply</div>
            <div className="mock-flow"><UserPlus size={14} /> Welcome</div>
            <div className="mock-flow mock-flow-settings"><Workflow size={14} /> Bot settings</div>
            <div className="mock-add"><Plus size={14} /> Add flow</div>
          </div>
          <div className="mock-main">
            <div className="mock-card mock-trigger">
              <span className="mock-icon"><Zap size={15} /></span>
              <div>
                <small>TRIGGER</small>
                <strong>Slash command</strong>
              </div>
              <code>/hello</code>
            </div>
            <div className="mock-line" />
            <div className="mock-card mock-action">
              <div className="mock-action-head">
                <span><MessageSquareText size={15} /> Send message</span>
                <small>ACTION 01</small>
              </div>
              <div className="mock-thread">
                <div className="mock-avatar" />
                <div className="mock-thread-body">
                  <div className="mock-author">zharforge <span>APP</span> <small>Today at 12:00</small></div>
                  <div className="mock-text">Hey @newmember 👋 I'm online and ready to help.</div>
                  <div className="mock-embed">
                    <div className="mock-embed-bar" />
                    <div>
                      <strong>Welcome to the server</strong>
                      <p>Try /hello to test your first flow.</p>
                    </div>
                  </div>
                  <div className="mock-file"><Paperclip size={13} /> welcome.png <span>48 KB</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FeatureVisual({ type }) {
  if (type === 'flow') {
    return (
      <div className="feature-mini-flow" aria-hidden="true">
        <span className="mini-node"><Zap size={13} /> /hello</span>
        <span className="mini-line" />
        <span className="mini-node mini-node-accent"><MessageSquareText size={13} /> Send message</span>
        <span className="mini-line" />
        <span className="mini-node"><Paperclip size={13} /> Attachment</span>
      </div>
    );
  }
  if (type === 'status') {
    return (
      <div className="feature-terminal" aria-hidden="true">
        <div><span>●</span> Bot status: Online</div>
        <div className="terminal-ok">Hosting handled for you</div>
        <div className="terminal-dim">Running bots restart automatically.</div>
      </div>
    );
  }
  return null;
}

export default function Landing() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const authError = params.get('auth_error');
  const signedIn = !loading && Boolean(user);
  const primaryHref = signedIn ? '/app' : '/api/auth/login';
  const primaryLabel = signedIn ? 'Open dashboard' : 'Continue with Discord';

  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <Link to="/" viewTransition className="landing-brand" aria-label="Zharforge home">
            <Logo />
          </Link>
          <nav className="landing-links" aria-label="Main navigation">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
          </nav>
          {signedIn ? (
            <Link to="/app" viewTransition className="btn btn-secondary btn-sm">Open dashboard <ArrowRight size={15} /></Link>
          ) : (
            <a href="/api/auth/login" className="btn btn-secondary btn-sm"><DiscordIcon size={16} /> Sign in</a>
          )}
        </div>
      </header>

      {authError && (
        <div className="landing-alert-wrap">
          <div className="alert alert-error" role="alert">
            <AlertCircle size={17} />
            <span>{AUTH_ERRORS[authError] || 'Something went wrong while signing in. Please try again.'}</span>
          </div>
        </div>
      )}

      <main>
        <section className="hero">
          <div className="hero-copy">
            <h1>
              Build Discord bots.<span className="hero-accent">Without writing code.</span>
            </h1>
            <p className="hero-lead">
              Zharforge is a visual Discord bot builder with hosting included. Create slash commands, auto-replies, and welcome messages for your server, then put your bot online with one click. No code to write and no server to set up.
            </p>
            <div className="hero-actions">
              <a href={primaryHref} className="btn btn-primary btn-lg">
                {signedIn ? <ArrowRight size={19} /> : <DiscordIcon size={19} />}
                {primaryLabel}
              </a>
              <a href="#features" className="btn btn-ghost btn-lg">See features</a>
            </div>
          </div>
          <HeroVisual />
        </section>

        <section id="features" className="landing-section features-section">
          <div className="section-head">
            <h2>What you can build with <span>Zharforge</span></h2>
            <p>Zharforge is a no-code Discord bot builder with hosting built in. Use it to set up slash commands, keyword auto-replies, welcome messages, and embeds for your server.</p>
          </div>
          <div className="feature-grid">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article key={feature.title} className={`feature-card${feature.wide ? ' feature-wide' : ''}`}>
                  <div className="feature-icon"><Icon size={20} /></div>
                  <h3>{feature.title}</h3>
                  <p>{feature.text}</p>
                  {feature.visual && <FeatureVisual type={feature.visual} />}
                </article>
              );
            })}
          </div>
        </section>

        <section id="how-it-works" className="landing-section how-section">
          <div className="section-head">
            <div className="eyebrow">How it works</div>
            <h2>Launch a Discord bot<br /> <span>in three steps</span></h2>
            <p>You need a Discord account and a bot token from the Discord Developer Portal. Everything else happens in your browser.</p>
          </div>
          <div className="steps-grid">
            {STEPS.map((step) => (
              <article key={step.number} className="step-card">
                <div className="step-number">{step.number}</div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <div>
            <Logo />
            <p>Visual Discord bot builder with hosting included.</p>
          </div>
          <nav className="footer-links" aria-label="Footer">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href={primaryHref}>{signedIn ? 'Dashboard' : 'Sign in'}</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
