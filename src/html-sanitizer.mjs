const NAMED_ENTITIES = Object.freeze({
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  sbquo: '‚',
  bdquo: '„',
  laquo: '«',
  raquo: '»',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  euro: '€',
  bull: '•',
  middot: '·',
  copy: '©',
  reg: '®',
  trade: '™',
  deg: '°',
  times: '×',
  divide: '÷',
  plusmn: '±',
  sect: '§',
  para: '¶',
  shy: '',
  zwj: '',
  zwnj: '',
  thinsp: ' ',
  ensp: ' ',
  emsp: ' ',
  oelig: 'œ',
  OElig: 'Œ',
  aelig: 'æ',
  AElig: 'Æ',
  eacute: 'é',
  Eacute: 'É',
  egrave: 'è',
  Egrave: 'È',
  ecirc: 'ê',
  Ecirc: 'Ê',
  euml: 'ë',
  Euml: 'Ë',
  agrave: 'à',
  Agrave: 'À',
  aacute: 'á',
  Aacute: 'Á',
  acirc: 'â',
  Acirc: 'Â',
  auml: 'ä',
  Auml: 'Ä',
  ugrave: 'ù',
  Ugrave: 'Ù',
  uacute: 'ú',
  Uacute: 'Ú',
  ucirc: 'û',
  Ucirc: 'Û',
  uuml: 'ü',
  Uuml: 'Ü',
  igrave: 'ì',
  Igrave: 'Ì',
  iacute: 'í',
  Iacute: 'Í',
  icirc: 'î',
  Icirc: 'Î',
  iuml: 'ï',
  Iuml: 'Ï',
  ograve: 'ò',
  Ograve: 'Ò',
  oacute: 'ó',
  Oacute: 'Ó',
  ocirc: 'ô',
  Ocirc: 'Ô',
  ouml: 'ö',
  Ouml: 'Ö',
  ccedil: 'ç',
  Ccedil: 'Ç',
  ntilde: 'ñ',
  Ntilde: 'Ñ',
  yuml: 'ÿ',
  Yuml: 'Ÿ',
});

const DANGEROUS_CONTAINERS = [
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'svg',
  'math',
  'noscript',
  'template',
  'head',
];

const HEADING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const BOLD_TAGS = new Set(['b', 'strong']);
const LIST_TAGS = new Set(['ul', 'ol']);
const BLOCK_BOUNDARY_TAGS = new Set([
  'p',
  'div',
  'section',
  'article',
  'header',
  'footer',
  'main',
  'aside',
  'blockquote',
  'pre',
  'hr',
  'table',
  'tr',
  'dl',
  'dt',
  'dd',
]);

/**
 * Decode named, decimal, and hexadecimal HTML entities once safely.
 * Rejects control characters and invalid Unicode code points.
 */
export function decodeHtmlEntities(input) {
  if (typeof input !== 'string' || input.length === 0) {
    return '';
  }

  return input.replace(/&(#x[0-9a-fA-F]{1,6}|#\d{1,7}|[a-zA-Z]{2,12});/g, (match, entity) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16);
      return safeCodePoint(code);
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      return safeCodePoint(code);
    }
    if (Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, entity)) {
      return NAMED_ENTITIES[entity];
    }
    return match;
  });
}

function safeCodePoint(code) {
  if (!Number.isInteger(code) || code <= 0 || code > 0x10ffff) {
    return '';
  }
  if (code >= 0xd800 && code <= 0xdfff) {
    return '';
  }
  if (code === 0x09 || code === 0x0a || code === 0x0d) {
    return ' ';
  }
  if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) {
    return '';
  }
  if (code === 0xa0) {
    return ' ';
  }
  return String.fromCodePoint(code);
}

/**
 * Remove HTML comments and dangerous tags along with their entire content.
 * Handles both paired and unclosed dangerous tags safely.
 */
export function stripDangerousContainers(rawHtml) {
  if (typeof rawHtml !== 'string' || rawHtml.length === 0) {
    return '';
  }

  let output = rawHtml.replace(/<!--[\s\S]*?-->/g, ' ');

  for (const tag of DANGEROUS_CONTAINERS) {
    const paired = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`, 'gi');
    output = output.replace(paired, ' ');
    const unclosed = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*$`, 'gi');
    output = output.replace(unclosed, ' ');
    const strayClose = new RegExp(`<\\/${tag}\\s*>`, 'gi');
    output = output.replace(strayClose, ' ');
  }

  return output;
}

/**
 * Linear-time HTML tokenizer that preserves quote boundaries inside attributes.
 */
function tokenizeHtml(html) {
  const tokens = [];
  const len = html.length;
  let i = 0;

  while (i < len) {
    const lt = html.indexOf('<', i);
    if (lt === -1) {
      tokens.push({ kind: 'text', value: html.slice(i) });
      break;
    }

    if (lt > i) {
      tokens.push({ kind: 'text', value: html.slice(i, lt) });
    }

    // Check if this looks like an HTML tag start: <letter or </letter or <!
    const nextChar = html[lt + 1] || '';
    if (!/[a-zA-Z/!]/.test(nextChar)) {
      tokens.push({ kind: 'text', value: '<' });
      i = lt + 1;
      continue;
    }

    let j = lt + 1;
    let quote = '';
    while (j < len) {
      const ch = html[j];
      if (quote) {
        if (ch === quote) {
          quote = '';
        }
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
      j += 1;
    }

    if (j >= len) {
      // Unclosed tag at EOF: drop it to prevent attribute/tag leakage
      break;
    }

    const rawTag = html.slice(lt + 1, j).trim();
    const closing = rawTag.startsWith('/');
    const selfClosing = rawTag.endsWith('/');
    const nameMatch = rawTag.match(/^\/?\s*([a-zA-Z][a-zA-Z0-9:-]*)/);
    if (nameMatch) {
      tokens.push({
        kind: 'tag',
        name: nameMatch[1].toLowerCase(),
        closing,
        selfClosing,
      });
    }

    i = j + 1;
  }

  return tokens;
}

/**
 * Clean a plain-text segment extracted from sanitized HTML tokens.
 */
export function cleanPlainText(raw) {
  if (typeof raw !== 'string' || raw.length === 0) {
    return '';
  }

  let text = decodeHtmlEntities(raw);
  // Strip any bare executable URI payloads (preserve French prose like "JavaScript : ...")
  text = text.replace(/\b(?:javascript|vbscript|data:text\/html):[^\s]*/gi, '');
  // Normalize whitespace & non-breaking spaces
  text = text
    .replace(/[\u00A0\u2007\u202F]/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return text;
}

/**
 * Strip all HTML tags and return clean plain text.
 */
export function stripHtmlToText(rawHtml) {
  if (typeof rawHtml !== 'string' || rawHtml.length === 0) {
    return '';
  }
  const safe = stripDangerousContainers(rawHtml);
  const tokens = tokenizeHtml(safe);
  const parts = [];
  for (const token of tokens) {
    if (token.kind === 'text') {
      parts.push(token.value);
    } else if (token.kind === 'tag' && (token.name === 'br' || BLOCK_BOUNDARY_TAGS.has(token.name) || token.name === 'li')) {
      parts.push(' ');
    }
  }
  return cleanPlainText(parts.join(''));
}

function nextSignificantToken(tokens, startIndex) {
  for (let k = startIndex; k < tokens.length; k += 1) {
    const t = tokens[k];
    if (t.kind === 'text') {
      if (cleanPlainText(t.value).length > 0) {
        return t;
      }
      continue;
    }
    if (t.kind === 'tag' && (t.name === 'span' || t.name === 'font' || t.name === 'u' || t.name === 'em' || t.name === 'i')) {
      continue;
    }
    return t;
  }
  return null;
}

function isStandaloneHeadingText(text) {
  if (!text || text.length < 2 || text.length > 120) {
    return false;
  }
  // Avoid turning a full multi-sentence paragraph into a heading
  const sentenceBreaks = (text.match(/[.!?]\s+[A-ZÀ-Ÿ]/g) || []).length;
  if (sentenceBreaks > 0) {
    return false;
  }
  return true;
}

function plainTextToBlocks(rawText) {
  const cleaned = decodeHtmlEntities(rawText).replace(/\r\n?/g, '\n');
  const sections = cleaned.split(/\n\s*\n/);
  const blocks = [];

  for (const section of sections) {
    const lines = section
      .split('\n')
      .map((line) => cleanPlainText(line))
      .filter(Boolean);

    if (lines.length === 0) {
      continue;
    }

    const bulletLines = lines.filter((line) => /^[-•*–—]\s+/.test(line));
    if (bulletLines.length === lines.length && lines.length >= 1) {
      blocks.push({
        type: 'list',
        items: lines.map((line) => line.replace(/^[-•*–—]\s+/, '').trim()).filter(Boolean),
      });
    } else {
      blocks.push({
        type: 'paragraph',
        text: lines.join(' '),
      });
    }
  }

  return blocks;
}

/**
 * Convert raw offer HTML into structured plain-text blocks.
 * Output: Array<{ type: 'heading' | 'paragraph' | 'list', text?: string, items?: string[] }>
 */
export function htmlToBlocks(rawHtml) {
  if (typeof rawHtml !== 'string' || rawHtml.trim().length === 0) {
    return [];
  }

  const safeHtml = stripDangerousContainers(rawHtml);
  const tokens = tokenizeHtml(safeHtml);
  const hasHtmlTags = tokens.some((t) => t.kind === 'tag');

  if (!hasHtmlTags) {
    return plainTextToBlocks(safeHtml);
  }

  const blocks = [];
  let paragraphParts = [];
  let headingParts = [];
  let boldParts = [];
  let listItems = [];
  let listItemParts = [];

  let headingDepth = 0;
  let boldCandidateDepth = 0;
  let listDepth = 0;
  let inListItem = false;

  const flushParagraph = () => {
    if (paragraphParts.length === 0) {
      return;
    }
    const text = cleanPlainText(paragraphParts.join(''));
    paragraphParts = [];
    if (text) {
      blocks.push({ type: 'paragraph', text });
    }
  };

  const flushListItem = () => {
    if (!inListItem) {
      return;
    }
    const text = cleanPlainText(listItemParts.join(''));
    listItemParts = [];
    inListItem = false;
    if (text) {
      listItems.push(text);
    }
  };

  const flushList = () => {
    flushListItem();
    if (listItems.length > 0) {
      blocks.push({ type: 'list', items: listItems });
      listItems = [];
    }
  };

  const flushHeading = () => {
    const text = cleanPlainText(headingParts.join(''));
    headingParts = [];
    if (text) {
      blocks.push({ type: 'heading', text });
    }
  };

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];

    if (token.kind === 'text') {
      if (headingDepth > 0) {
        headingParts.push(token.value);
      } else if (boldCandidateDepth > 0) {
        boldParts.push(token.value);
      } else if (inListItem) {
        listItemParts.push(token.value);
      } else {
        paragraphParts.push(token.value);
      }
      continue;
    }

    const { name, closing } = token;

    if (HEADING_TAGS.has(name)) {
      if (!closing) {
        if (boldCandidateDepth > 0) {
          paragraphParts.push(...boldParts);
          boldParts = [];
          boldCandidateDepth = 0;
        }
        flushParagraph();
        flushList();
        headingDepth += 1;
      } else if (headingDepth > 0) {
        headingDepth -= 1;
        if (headingDepth === 0) {
          flushHeading();
        }
      }
      continue;
    }

    if (LIST_TAGS.has(name)) {
      if (!closing) {
        if (boldCandidateDepth > 0) {
          const text = cleanPlainText(boldParts.join(''));
          boldParts = [];
          boldCandidateDepth = 0;
          if (isStandaloneHeadingText(text)) {
            blocks.push({ type: 'heading', text });
          } else if (text) {
            paragraphParts.push(text);
          }
        }
        flushParagraph();
        listDepth += 1;
      } else if (listDepth > 0) {
        listDepth -= 1;
        if (listDepth === 0) {
          flushList();
        }
      }
      continue;
    }

    if (name === 'li') {
      if (!closing) {
        if (listDepth === 0) {
          flushParagraph();
          listDepth = 1;
        }
        flushListItem();
        inListItem = true;
      } else {
        flushListItem();
      }
      continue;
    }

    if (BOLD_TAGS.has(name) && headingDepth === 0 && !inListItem && listDepth === 0) {
      if (!closing) {
        const hasPendingText = cleanPlainText(paragraphParts.join('')).length > 0;
        if (!hasPendingText && boldCandidateDepth === 0) {
          paragraphParts = [];
          boldParts = [];
          boldCandidateDepth = 1;
        } else if (boldCandidateDepth > 0) {
          boldCandidateDepth += 1;
        }
      } else if (boldCandidateDepth > 0) {
        boldCandidateDepth -= 1;
        if (boldCandidateDepth === 0) {
          const candidateText = cleanPlainText(boldParts.join(''));
          boldParts = [];
          const next = nextSignificantToken(tokens, i + 1);
          const followedByBreak =
            next === null ||
            (next.kind === 'tag' &&
              (next.name === 'br' ||
                HEADING_TAGS.has(next.name) ||
                LIST_TAGS.has(next.name) ||
                BLOCK_BOUNDARY_TAGS.has(next.name)));

          if (followedByBreak && isStandaloneHeadingText(candidateText)) {
            blocks.push({ type: 'heading', text: candidateText });
          } else if (candidateText) {
            paragraphParts.push(candidateText);
          }
        }
      }
      continue;
    }

    if (name === 'br') {
      if (headingDepth > 0) {
        headingParts.push(' ');
      } else if (boldCandidateDepth > 0) {
        boldParts.push(' ');
      } else if (inListItem) {
        listItemParts.push(' ');
      } else {
        const next = nextSignificantToken(tokens, i + 1);
        const isDoubleBreak = next !== null && next.kind === 'tag' && next.name === 'br';
        const followedByBlock =
          next !== null &&
          next.kind === 'tag' &&
          (HEADING_TAGS.has(next.name) ||
            LIST_TAGS.has(next.name) ||
            BLOCK_BOUNDARY_TAGS.has(next.name) ||
            (BOLD_TAGS.has(next.name) && !next.closing));
        if (isDoubleBreak || followedByBlock) {
          flushParagraph();
        } else {
          paragraphParts.push(' ');
        }
      }
      continue;
    }

    if (BLOCK_BOUNDARY_TAGS.has(name)) {
      if (inListItem) {
        listItemParts.push(' ');
      } else if (headingDepth > 0) {
        headingParts.push(' ');
      } else {
        if (boldCandidateDepth > 0) {
          const text = cleanPlainText(boldParts.join(''));
          boldParts = [];
          boldCandidateDepth = 0;
          if (isStandaloneHeadingText(text)) {
            blocks.push({ type: 'heading', text });
          } else if (text) {
            paragraphParts.push(text);
          }
        }
        flushParagraph();
      }
    }
  }

  // Flush any trailing buffers
  if (headingParts.length > 0) {
    flushHeading();
  }
  if (boldParts.length > 0) {
    const text = cleanPlainText(boldParts.join(''));
    if (isStandaloneHeadingText(text)) {
      blocks.push({ type: 'heading', text });
    } else if (text) {
      paragraphParts.push(text);
    }
  }
  flushParagraph();
  flushList();

  return blocks;
}

/**
 * Validate external URLs strictly: only https:// URLs without control characters are accepted.
 */
export function sanitizeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048 || /[\u0000-\u001F\u007F]/.test(trimmed)) {
    return null;
  }
  if (!trimmed.toLowerCase().startsWith('https://')) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}
