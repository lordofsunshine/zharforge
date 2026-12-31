const A4_WIDTH = 794;
const A4_HEIGHT = 1123;

function element(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function createPage(root, meta) {
  const page = element('section', 'docs-pdf-page');
  const head = element('header', 'docs-pdf-page-head');
  head.innerHTML = `
    <span class="docs-pdf-page-brand">
      <span class="docs-pdf-page-mark">z</span>
      <span>zhar<span>forge</span></span>
      <span class="docs-pdf-page-slash">/</span>
      <span class="docs-pdf-page-doc">Docs</span>
    </span>
    <span class="docs-pdf-page-label">${meta.label}</span>
  `;
  const content = element('div', 'docs-pdf-page-content docs-prose');
  const foot = element('footer', 'docs-pdf-page-foot');
  foot.innerHTML = '<span>zharforge-flows · version 1</span><span class="docs-pdf-page-num"></span>';
  page.append(head, content, foot);
  root.appendChild(page);
  return { page, content, foot };
}

function buildCover(root, meta) {
  const cover = element('section', 'docs-pdf-page docs-pdf-cover');
  cover.innerHTML = `
    <div class="docs-pdf-cover-top">
      <span class="docs-pdf-cover-brand">
        <span class="docs-pdf-cover-mark">z</span>
        <span class="docs-pdf-cover-word">zhar<span>forge</span></span>
        <span class="docs-pdf-cover-tag">Docs</span>
      </span>
      <span class="docs-pdf-cover-kind">Reference · v1</span>
    </div>
    <div class="docs-pdf-cover-main">
      <span class="docs-pdf-eyebrow">Zharforge documentation</span>
      <h1>Build bot flows<br />as JSON</h1>
      <p>Every trigger, action, button and runtime setting available in Zharforge, plus the JSON file format the builder imports.</p>
      <div class="docs-pdf-cover-chips">
        <span>11 trigger types</span>
        <span>16 action types</span>
        <span>5 button actions</span>
      </div>
    </div>
    <div class="docs-pdf-cover-panel">
      <div><span>Format</span><code>zharforge-flows</code></div>
      <div><span>Version</span><code>1</code></div>
      <div><span>Sections</span><code>${meta.sectionCount}</code></div>
      <div><span>Generated</span><code>${meta.date}</code></div>
    </div>
    <div class="docs-pdf-cover-foot">
      <span>No-code Discord bot builder and hosting</span>
      <span>zharforge · ${meta.year}</span>
    </div>
  `;
  root.appendChild(cover);
  return cover;
}

function buildContentsPage(root, sections, meta) {
  const info = createPage(root, { label: 'Contents' });
  const intro = element('div', 'docs-pdf-contents-head');
  intro.innerHTML = `
    <span class="docs-pdf-eyebrow">Contents</span>
    <h2>Everything in these docs</h2>
    <p>${sections.length} sections covering triggers, actions, rich messages, variables, setup and limits.</p>
  `;
  const grid = element('div', 'docs-pdf-toc');
  sections.forEach((section, index) => {
    const item = element('div', 'docs-pdf-toc-item');
    const number = element('span', '', String(index + 1).padStart(2, '0'));
    const label = element('strong', '', section.label);
    item.append(number, label);
    grid.appendChild(item);
  });
  info.content.append(intro, grid);
  return info;
}

function createPrintState(root, pages) {
  const startPage = (label) => {
    const page = createPage(root, { label });
    pages.push(page);
    return page;
  };
  return { root, pages, startPage };
}

function fits(state) {
  return state.content.scrollHeight <= state.content.clientHeight + 1;
}

function placeTableBlock(block, state, startPage) {
  const sourceTable = block.querySelector('table');
  const sourceBody = sourceTable?.tBodies?.[0];
  if (!sourceBody || sourceBody.rows.length === 0) {
    state.content.appendChild(block);
    return state;
  }
  const rows = [...sourceBody.rows].map((row) => row.cloneNode(true));
  const makeWrapper = () => {
    const wrap = block.cloneNode(false);
    const table = sourceTable.cloneNode(false);
    if (sourceTable.tHead) table.appendChild(sourceTable.tHead.cloneNode(true));
    const body = document.createElement('tbody');
    table.appendChild(body);
    wrap.appendChild(table);
    return { wrap, body };
  };

  let current = makeWrapper();
  let index = 0;
  let active = state;
  active.content.appendChild(current.wrap);

  while (index < rows.length) {
    current.body.appendChild(rows[index]);
    if (!fits(active)) {
      current.body.removeChild(rows[index]);
      if (current.body.children.length === 0) {
        if (active.content.children.length > 1) {
          active.content.removeChild(current.wrap);
          active = startPage('Reference');
          current = makeWrapper();
          active.content.appendChild(current.wrap);
          continue;
        }
        current.body.appendChild(rows[index]);
        index += 1;
        if (index >= rows.length) break;
        active = startPage('Reference');
        current = makeWrapper();
        active.content.appendChild(current.wrap);
        continue;
      }
      if (index >= rows.length) break;
      active = startPage('Reference');
      current = makeWrapper();
      active.content.appendChild(current.wrap);
      continue;
    }
    index += 1;
  }
  return active;
}

function placeBlock(block, state, startPage) {
  let active = state;
  while (true) {
    active.content.appendChild(block);
    if (fits(active)) return active;
    active.content.removeChild(block);

    if (block.classList.contains('docs-table-wrap') && block.querySelector('table tbody tr')) {
      return placeTableBlock(block, active, startPage);
    }

    if (active.content.children.length === 0) {
      if (block.classList.contains('docs-pdf-group')) {
        const parts = [...block.children].map((child) => child.cloneNode(true));
        let nextState = active;
        for (const part of parts) nextState = placeBlock(part, nextState, startPage);
        return nextState;
      }
      active.content.appendChild(block);
      return active;
    }

    active = startPage('Reference');
  }
}

function collectSectionBlocks(section) {
  const blocks = [];
  const prose = section.querySelector('.docs-prose');
  if (!prose) return blocks;
  const children = [...prose.children];
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index];
    if (child.tagName === 'H3' && children[index + 1]) {
      const next = children[index + 1];
      const group = element('div', 'docs-pdf-group');
      group.append(child.cloneNode(true), next.cloneNode(true));
      blocks.push(group);
      index += 1;
      continue;
    }
    blocks.push(child.cloneNode(true));
  }
  return blocks;
}

function buildDocumentPages(root, pages, startPage) {
  const sections = [...document.querySelectorAll('.docs-content .docs-section')];
  let state = startPage('Reference');
  let currentSection = '';

  for (const section of sections) {
    const heading = section.querySelector('h2')?.textContent?.trim() || '';
    const head = element('div', 'docs-pdf-section-head');
    const sourceHead = section.querySelector('.docs-section-head');
    if (sourceHead) head.innerHTML = sourceHead.innerHTML;
    if (state.content.children.length > 0 && state.content.scrollHeight > state.content.clientHeight - 190) {
      state = startPage(heading || 'Reference');
    }
    currentSection = heading || currentSection;
    state = placeBlock(head, state, () => startPage(currentSection || 'Reference'));

    for (const block of collectSectionBlocks(section)) {
      state = placeBlock(block, state, () => startPage(currentSection || 'Reference'));
    }
  }

  return state;
}

function applyPageNumbers(pages) {
  const total = pages.length;
  pages.forEach((info, index) => {
    const number = info.foot.querySelector('.docs-pdf-page-num');
    if (number) number.textContent = `${index + 1} / ${total}`;
  });
}

export async function buildDocsPdf({ sections = [], onProgress } = {}) {
  if (document.fonts?.ready) await document.fonts.ready;
  const [{ jsPDF }, html2canvasModule] = await Promise.all([import('jspdf'), import('html2canvas')]);
  const html2canvas = html2canvasModule.default || html2canvasModule;

  const root = element('div', 'docs-pdf-doc');
  root.setAttribute('aria-hidden', 'true');
  document.body.appendChild(root);

  try {
    const now = new Date();
    const meta = {
      date: now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      year: now.getFullYear(),
      sectionCount: sections.length
    };
    const cover = buildCover(root, meta);
    const pages = [];
    const { startPage } = createPrintState(root, pages);
    const contents = buildContentsPage(root, sections, meta);
    pages.push(contents);
    buildDocumentPages(root, pages, startPage);
    applyPageNumbers(pages);

    const allPages = [cover, ...pages.map((info) => info.page)];
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    pdf.setProperties({
      title: 'Zharforge Docs',
      subject: 'Zharforge flow JSON reference',
      author: 'Zharforge',
      creator: 'Zharforge Docs'
    });

    for (let index = 0; index < allPages.length; index += 1) {
      onProgress?.({ current: index + 1, total: allPages.length });
      await new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
      const canvas = await html2canvas(allPages[index], {
        scale: 2,
        backgroundColor: '#060607',
        logging: false,
        useCORS: true,
        width: A4_WIDTH,
        height: A4_HEIGHT,
        windowWidth: 1280,
        windowHeight: 1200,
        scrollX: 0,
        scrollY: 0
      });
      const image = canvas.toDataURL('image/jpeg', 0.92);
      if (index > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(image, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }

    return pdf;
  } finally {
    root.remove();
  }
}

export async function downloadDocsPdf({ sections = [], onProgress } = {}) {
  const pdf = await buildDocsPdf({ sections, onProgress });
  pdf.save('zharforge-docs.pdf');
}
