import { Element, HtmlParser, type Node, Text } from '@angular/compiler';

const parser = new HtmlParser();
const PROSE = new Set(['p', 'li', 'td', 'th', 'blockquote']);
const HEADING = /^h[1-6]$/;
const INLINE = new Set(['a', 'span', 'strong', 'em', 'b', 'i']);
const SKIP = new Set(['pre', 'code', 'bdi', 'bdo', 'script', 'style', 'nav']);
const PERSIAN = /[آ-ی]/;
const LABEL =
  /(?:^|[\s،؛(])([A-Za-z][\w-]*(?:[ \t]+[A-Za-z][\w-]*)*\s+\(\s*)$/;

// Match whole tokens only. A Persian comma belongs to the surrounding RTL
// sentence; isolating the term before it also works for lists of links.
const RULES = [
  /(?<![\w./])\d+(?:\.\d+)?[ \t]+(?:[KMGT]i?B|bytes?|ms|[µμn]s|s|Hz|[kMG]Hz)\b/g,
  /(?<![\w./])~?\d+(?:\.\d+)?%(?!\w)/g,
  /(?<![\w./])(?:v?\d+(?:\.\d+)*\.x|v?\d+(?:\.\d+)+\+|v\d+\+)(?![\w+])/g,
  /(?<![\w./])(?:@|&#64;)[\w-]+\/[\w-]+(?:\.[\w-]+)*(?![\w/-])/g,
  /(?<![\w./-])[A-Za-z][\w.-]*(?:[ \t]+[A-Za-z][\w.-]*)* \((?:@|&#64;)?[A-Za-z][\w .,/-]*\)/g,
  /(?<![\w./-])[A-Za-z][\w.-]*(?:[ \t]+[A-Za-z][\w.-]*)*(?=،\s*[A-Za-z])/g,
];

interface Range {
  start: number;
  end: number;
}

// Keep offsets relative to the original template, including encoded entities.
// Mask Angular expressions and literal URLs without shifting those offsets.
function proseText(node: Text): string {
  return node.tokens
    .map(token => {
      const source = token.sourceSpan.toString();
      return token.parts[0] === '{{' ? '\uFFFC'.repeat(source.length) : source;
    })
    .join('')
    .replace(/(?:https?:\/\/|www\.)[^\s،]+/g, url => '\uFFFC'.repeat(url.length));
}

/**
 * Insert direction boundaries only at source offsets. Re-serializing the
 * template would change Angular bindings, entities and attribute casing.
 */
export function isolateBidiLabels(html: string): string {
  if (!PERSIAN.test(html)) return html;
  const { rootNodes, errors } = parser.parse(html, '');
  if (errors.length) return html;

  const blocks: Element[] = [];
  function visit(nodes: Node[]) {
    for (const node of nodes) {
      if (!(node instanceof Element) || protectedElement(node)) continue;
      if (PROSE.has(node.name) || HEADING.test(node.name)) {
        blocks.push(node);
      }
      visit(node.children);
    }
  }
  visit(rootNodes);

  // Translated navigation outside the article should not enable the rules
  // for English headings when processing an already generated template.
  if (!blocks.some(block => PERSIAN.test(block.sourceSpan.toString()))) {
    return html;
  }
  const ranges: Range[] = [];
  for (const block of blocks) collectRanges(block, ranges);

  // Prefer the whole phrase when a more specific token falls inside it.
  ranges.sort((a, b) => a.start - b.start || b.end - a.end);
  let output = '';
  let cursor = 0;
  for (const { start, end } of ranges) {
    if (start < cursor) continue;
    output += html.slice(cursor, start);
    output += `<bdi dir="ltr">${html.slice(start, end)}</bdi>`;
    cursor = end;
  }
  return output + html.slice(cursor);
}

function protectedElement(node: Element): boolean {
  return SKIP.has(node.name) || node.attrs.some(attr => attr.name === 'dir');
}

// Keep siblings at each level together so a match may include an entire
// link or emphasis element, but never only its opening or closing tag.
interface Part extends Range {
  node: Text | Element;
}

function sourceOffset(part: Part, index: number): number | undefined {
  const { node, start, end } = part;
  if (node instanceof Text) return node.sourceSpan.start.offset + index - start;
  if (index === start) return node.sourceSpan.start.offset;
  if (index === end) return node.sourceSpan.end.offset;
  return undefined;
}

function collectRanges(block: Element, ranges: Range[]) {
  let text = '';
  const groups: Part[][] = [];

  function read(nodes: Node[]) {
    const parts: Part[] = [];
    for (const node of nodes) {
      const start = text.length;
      if (node instanceof Text) {
        text += proseText(node);
      } else if (
        node instanceof Element &&
        INLINE.has(node.name) &&
        !protectedElement(node)
      ) {
        read(node.children);
      } else {
        text += '\uFFFC';
        continue;
      }
      parts.push({ node, start, end: text.length });
    }
    // Prefer inserting inside the innermost matching element.
    groups.push(parts);
  }
  read(block.children);
  if (!PERSIAN.test(text) && !HEADING.test(block.name)) return;

  for (const rule of RULES) {
    for (const match of Array.from(text.matchAll(rule))) {
      const left = match.index;
      const right = left + match[0].length;
      for (const parts of groups) {
        const first = parts.find(p => p.start <= left && left < p.end);
        const last = parts.find(p => p.start < right && right <= p.end);
        if (!first || !last) continue;
        const start = sourceOffset(first, left);
        const end = sourceOffset(last, right);
        if (start === undefined || end === undefined) continue;
        ranges.push({ start, end });
        break;
      }
    }
  }

  // A label followed by parenthesized code deliberately spans three siblings.
  block.children.forEach((node, index, siblings) => {
    if (!(node instanceof Element) || node.name !== 'code' || node.attrs.length) {
      return;
    }
    const before = siblings[index - 1];
    const after = siblings[index + 1];
    if (!(before instanceof Text) || !(after instanceof Text)) return;
    const label = LABEL.exec(proseText(before));
    const closing = /^\s*\)/.exec(after.sourceSpan.toString());
    if (!label || !closing) return;
    ranges.push({
      start: before.sourceSpan.end.offset - label[1].length,
      end: after.sourceSpan.start.offset + closing[0].length,
    });
  });
}
