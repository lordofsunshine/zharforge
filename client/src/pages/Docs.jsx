import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, Loader2 } from 'lucide-react';
import { Logo } from '../components/Logo.jsx';
import { downloadDocsPdf } from '../lib/docsPdf.js';
import { useBusy } from '../lib/useBusy.js';
import { useToast } from '../context/ToastContext.jsx';
import { SECTIONS } from './docs/shared.jsx';
import DocsBasics from './docs/DocsBasics.jsx';
import DocsActions from './docs/DocsActions.jsx';
import DocsReference from './docs/DocsReference.jsx';


export default function Docs() {
  const { push } = useToast();
  const [pdfProgress, setPdfProgress] = useState(null);
  const [downloading, beginDownloading, endDownloading] = useBusy(false);

  useEffect(() => {
    const previous = document.title;
    document.title = 'Zharforge Docs: Discord Bot Flow JSON Reference';
    return () => { document.title = previous; };
  }, []);

  const handleDownloadPdf = async () => {
    if (!beginDownloading()) return;
    setPdfProgress({ current: 0, total: 0 });
    try {
      await downloadDocsPdf({
        sections: SECTIONS,
        onProgress: ({ current, total }) => setPdfProgress({ current, total })
      });
      await endDownloading();
      push('PDF downloaded.', 'success');
    } catch (error) {
      await endDownloading();
      console.error(error);
      push('Could not generate the PDF. Try again.', 'error');
    } finally {
      setPdfProgress(null);
    }
  };

  const downloadLabel = downloading
    ? pdfProgress?.total > 0
      ? `${pdfProgress.current}/${pdfProgress.total}`
      : 'Preparing'
    : 'Download PDF';

  return (
    <div className="docs-page">
      <header className="docs-topbar">
        <div className="docs-topbar-inner">
          <Link to="/" viewTransition className="docs-brand" aria-label="Zharforge home">
            <Logo />
            <span className="docs-brand-tag">Docs</span>
          </Link>
          <nav className="docs-top-actions" aria-label="Documentation navigation">
            <Link to="/" viewTransition className="btn btn-ghost btn-sm">Home</Link>
            <button
              type="button"
              className={`btn btn-secondary btn-sm docs-download-btn${downloading ? ' is-busy' : ''}`}
              onClick={handleDownloadPdf}
              disabled={downloading}
              aria-label="Download documentation as PDF"
            >
              {downloading ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
              <span data-download-label>{downloadLabel}</span>
            </button>
            <Link to="/app" viewTransition className="btn btn-primary btn-sm">
              Open builder <ArrowRight size={15} />
            </Link>
          </nav>
        </div>
      </header>

      <div className="docs-hero">
        <div className="docs-hero-copy">
          <h1>Build bot flows as JSON</h1>
          <p>
            This page is the reference for every trigger, action and button available in Zharforge, and for the JSON file the builder imports. Write the file by hand or generate it with a script, import it into a bot, save, and start the bot. Zharforge runs the flows on its own runtime, so imported JSON never executes arbitrary code.
          </p>
          <div className="docs-hero-actions">
            <a href="#file-format" className="btn btn-primary">
              <Code2 size={16} /> JSON format
            </a>
            <a href="#examples" className="btn btn-secondary">
              <Play size={15} /> Complete examples
            </a>
            <button type="button" className={`btn btn-secondary${downloading ? ' is-busy' : ''}`} onClick={handleDownloadPdf} disabled={downloading}>
              {downloading ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
              {downloading ? `Generating PDF ${pdfProgress?.total > 0 ? `${pdfProgress.current}/${pdfProgress.total}` : ''}` : 'Download PDF'}
            </button>
          </div>
        </div>
        <div className="docs-hero-panel" aria-label="Format summary">
          <div className="docs-hero-row">
            <span>Format</span>
            <code>zharforge-flows</code>
          </div>
          <div className="docs-hero-row">
            <span>Version</span>
            <code>1</code>
          </div>
          <div className="docs-hero-row">
            <span>Triggers</span>
            <code>11 types</code>
          </div>
          <div className="docs-hero-row">
            <span>Actions</span>
            <code>16 types</code>
          </div>
          <div className="docs-hero-row">
            <span>Button actions</span>
            <code>5 types</code>
          </div>
        </div>
      </div>

      <div className="docs-layout">
        <aside className="docs-toc" aria-label="On this page">
          <div className="docs-toc-title"><ListTree size={14} /> On this page</div>
          <nav>
            {SECTIONS.map((section, index) => (
              <a key={section.id} href={`#${section.id}`}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                {section.label}
              </a>
            ))}
          </nav>
        </aside>

        <main className="docs-content">
          <DocsBasics />
          <DocsActions />
          <DocsReference />

          <div className="docs-end">
            <div>
              <strong>Ready to try a file?</strong>
              <span>Open your bot, import the JSON and press Save.</span>
            </div>
            <Link to="/app" viewTransition className="btn btn-primary">
              Open builder <ArrowRight size={15} />
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}
