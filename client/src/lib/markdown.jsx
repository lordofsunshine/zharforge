import { Fragment } from 'react';

function renderToken(token, raw, tokens, key) {
  const data = tokens?.[token];
  if (!data) {
    return <span key={key} className="md-token-raw">{raw}</span>;
  }
  if (data.mention) {
    return <span key={key} className="preview-mention">{data.label}</span>;
  }
  return <Fragment key={key}>{data.label}</Fragment>;
}

function parseInline(text, tokens, prefix = '') {
  const nodes = [];
  let index = 0;
  let keyIndex = 0;

  const push = (node) => {
    nodes.push(<Fragment key={`${prefix}${keyIndex}`}>{node}</Fragment>);
    keyIndex += 1;
  };

  while (index < text.length) {
    const rest = text.slice(index);

    if (text[index] === '\\' && index + 1 < text.length) {
      push(text[index + 1]);
      index += 2;
      continue;
    }

    if (text[index] === '`') {
      const end = text.indexOf('`', index + 1);
      if (end > index + 1) {
        push(<code className="md-code-inline">{text.slice(index + 1, end)}</code>);
        index = end + 1;
        continue;
      }
    }

    if (rest.startsWith('***')) {
      const end = text.indexOf('***', index + 3);
      if (end > index + 2) {
        push(<strong><em>{parseInline(text.slice(index + 3, end), tokens, `${prefix}${keyIndex}-`)}</em></strong>);
        index = end + 3;
        continue;
      }
    }

    const pairs = [
      ['**', (inner) => <strong>{inner}</strong>],
      ['__', (inner) => <u>{inner}</u>],
      ['~~', (inner) => <s>{inner}</s>],
      ['||', (inner) => <span className="md-spoiler">{inner}</span>],
      ['*', (inner) => <em>{inner}</em>],
      ['_', (inner) => <em>{inner}</em>]
    ];
    let matched = false;
    for (const [delimiter, wrap] of pairs) {
      if (!rest.startsWith(delimiter)) continue;
      if (delimiter.length === 1 && rest.startsWith(delimiter + delimiter)) continue;
      const end = text.indexOf(delimiter, index + delimiter.length);
      if (end > index + delimiter.length) {
        const inner = text.slice(index + delimiter.length, end);
        push(wrap(parseInline(inner, tokens, `${prefix}${keyIndex}-`)));
        index = end + delimiter.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/i.exec(rest);
    if (link) {
      push(
        <a className="md-link" href={link[2]} target="_blank" rel="noreferrer">
          {parseInline(link[1], tokens, `${prefix}${keyIndex}-`)}
        </a>
      );
      index += link[0].length;
      continue;
    }

    const emoji = /^<(a?):([a-zA-Z0-9_]+):(\d+)>/.exec(rest);
    if (emoji) {
      const animated = emoji[1] === 'a';
      push(
        <img
          className="md-emoji"
          src={`https://cdn.discordapp.com/emojis/${emoji[3]}.${animated ? 'gif' : 'png'}?size=24`}
          alt={`:${emoji[2]}:`}
          loading="lazy"
          onError={(event) => { event.currentTarget.style.display = 'none'; }}
        />
      );
      index += emoji[0].length;
      continue;
    }

    const userMention = /^<@!?(\d+)>/.exec(rest);
    if (userMention) {
      push(<span className="preview-mention">@user</span>);
      index += userMention[0].length;
      continue;
    }

    const roleMention = /^<@&(\d+)>/.exec(rest);
    if (roleMention) {
      push(<span className="preview-mention">@role</span>);
      index += roleMention[0].length;
      continue;
    }

    const channelMention = /^<#(\d+)>/.exec(rest);
    if (channelMention) {
      push(<span className="preview-mention">#channel</span>);
      index += channelMention[0].length;
      continue;
    }

    const tokenMatch = /^\{([^{}]+)\}/.exec(rest);
    if (tokenMatch) {
      const token = tokenMatch[1];
      const known = Object.prototype.hasOwnProperty.call(tokens || {}, token)
        || token.startsWith('userVar:')
        || token.startsWith('serverVar:')
        || token.startsWith('modal.');
      if (known) {
        push(renderToken(token, tokenMatch[0], tokens, `${prefix}${keyIndex}-token`));
        index += tokenMatch[0].length;
        continue;
      }
    }

    const nextSpecial = rest.slice(1).search(/[\\`*_~|\[<{]/);
    if (nextSpecial === -1) {
      push(rest);
      break;
    }
    push(rest.slice(0, nextSpecial + 1));
    index += nextSpecial + 1;
  }

  return nodes;
}

function renderInlineLines(text, tokens, prefix) {
  const lines = text.split('\n');
  return lines.map((line, index) => (
    <Fragment key={`${prefix}-line-${index}`}>
      {index > 0 && <br />}
      {parseInline(line, tokens, `${prefix}-${index}-`)}
    </Fragment>
  ));
}

function parseBlocks(text, tokens) {
  const lines = text.split('\n');
  const blocks = [];
  let index = 0;
  let blockKey = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trimStart();
    const key = `block-${blockKey}`;
    blockKey += 1;

    if (trimmed.startsWith('```')) {
      const code = [];
      index += 1;
      while (index < lines.length && !lines[index].trimStart().startsWith('```')) {
        code.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(
        <pre key={key} className="md-code-block">
          <code>{code.join('\n')}</code>
        </pre>
      );
      continue;
    }

    if (line.startsWith('>>>')) {
      const rest = [line.slice(3).replace(/^ /, ''), ...lines.slice(index + 1)].join('\n');
      blocks.push(
        <blockquote key={key} className="md-quote">
          {renderInlineLines(rest, tokens, key)}
        </blockquote>
      );
      break;
    }

    if (line.startsWith('>')) {
      const quoteLines = [];
      while (index < lines.length && lines[index].startsWith('>')) {
        quoteLines.push(lines[index].replace(/^> ?/, ''));
        index += 1;
      }
      blocks.push(
        <blockquote key={key} className="md-quote">
          {quoteLines.map((quoteLine, lineIndex) => (
            <Fragment key={`${key}-${lineIndex}`}>
              {lineIndex > 0 && <br />}
              {parseInline(quoteLine, tokens, `${key}-${lineIndex}-`)}
            </Fragment>
          ))}
        </blockquote>
      );
      continue;
    }

    const paragraph = [];
    while (
      index < lines.length
      && !lines[index].trimStart().startsWith('```')
      && !lines[index].startsWith('>')
    ) {
      paragraph.push(lines[index]);
      index += 1;
    }
    blocks.push(
      <Fragment key={key}>
        {paragraph.map((paragraphLine, lineIndex) => (
          <Fragment key={`${key}-${lineIndex}`}>
            {lineIndex > 0 && <br />}
            {parseInline(paragraphLine, tokens, `${key}-${lineIndex}-`)}
          </Fragment>
        ))}
      </Fragment>
    );
  }

  return blocks;
}

export function Markdown({ value, tokens = {} }) {
  const text = String(value ?? '').replace(/\r\n?/g, '\n');
  if (!text) return null;
  return <>{parseBlocks(text, tokens)}</>;
}
