import { describe, expect, it } from 'vitest';
import { isolateBidiLabels } from './isolateBidiLabels';
import { renderNestJSMarkdown } from './renderNestJSMarkdown';

describe('RTL inline labels', () => {
  const render = renderNestJSMarkdown();

  it('isolates each item of the Pipes table, leaving Persian delimiters outside', () => {
    const cell =
      'body\n (<code>@Body()</code>)، query (<code>@Query()</code>)، param (<code>@Param()</code>)';
    const html = render(
      `<table><tr><td>آرگومان ${cell} یا پارامتر سفارشی</td></tr></table>`,
    );
    expect(html).toContain(
      'آرگومان <bdi dir="ltr">body\n (<code>&#64;Body()</code>)</bdi>، ' +
        '<bdi dir="ltr">query (<code>&#64;Query()</code>)</bdi>، ' +
        '<bdi dir="ltr">param (<code>&#64;Param()</code>)</bdi> یا پارامتر سفارشی',
    );
    expect(isolateBidiLabels(html)).toBe(html);
  });

  it('handles multi-word Markdown labels and preserves Angular whitespace', () => {
    const html = render(
      'از **گزینه** SQL Server (`@prisma/adapter-mssql`) استفاده کنید.',
    );
    expect(html).toContain(
      '<strong>گزینه</strong>&ngsp;<bdi dir="ltr">SQL Server (<code>&#64;prisma/adapter-mssql</code>)</bdi>',
    );
  });

  it('preserves original HTML, bindings and entities around a match', () => {
    const label = 'kebab-case (<code>&#39;script-src&#39;</code>)';
    const html = `<p>مثال {{ value }} <a routerLink="/api">لینک</a> ${label}.</p>`;
    expect(isolateBidiLabels(html)).toBe(
      html.replace(label, `<bdi dir="ltr">${label}</bdi>`),
    );
  });

  it('only changes the Persian list item, even in a mixed-language document', () => {
    const label = 'Provider (<code>CatsService</code>)';
    const html = `<ul><li>یک ${label}</li><li>Use ${label}</li></ul>`;
    expect(isolateBidiLabels(html)).toBe(
      `<ul><li>یک <bdi dir="ltr">${label}</bdi></li><li>Use ${label}</li></ul>`,
    );
  });

  it.each([
    '<p>Use body (<code>@Body()</code>).</p>',
    '<p>پارامتر (<code>@Param()</code>)</p>',
    '<p>مثال body (<code>body</code> یا مقدار دیگر)</p>',
    '<p dir="ltr">مثال body (<code>body</code>)</p>',
    '<pre><code>مثال body (<code>body</code>)</code></pre>',
    '<p>مثال <a href="/test">body (<code>body</code>)</a></p>',
    '<p>مثال <bdi dir="ltr">body (<code>body</code>)</bdi></p>',
  ])('leaves unrelated or explicitly directed markup unchanged: %s', html => {
    expect(isolateBidiLabels(html)).toBe(html);
  });
});

describe('BiDi in mixed Persian and English prose', () => {
  const render = renderNestJSMarkdown();
  const ltr = (value: string) => `<bdi dir="ltr">${value}</bdi>`;

  it.each([
    '40 ms',
    '128 MiB',
    '2.5 GB',
    '100 bytes',
    '50%',
    '~5%',
    '3.5%',
    'v22.12+',
    'v26+',
    '22.x',
    'v12.x',
    '@nestjs/axios',
    'Dependency Injection (DI)',
    'OOP (Object-Oriented Programming)',
    'OAuth (RFC 8252)',
  ])('keeps %s intact without absorbing punctuation', value => {
    const html = `<p>نمونهٔ ${value}، در متن.</p>`;
    const result = isolateBidiLabels(html);
    expect(result).toBe(html.replace(value, ltr(value)));
    expect(isolateBidiLabels(result)).toBe(result);
  });

  it('keeps Markdown emphasis and the separators of a version list', () => {
    const html = render('نسخهٔ **v22.22.3+، v24.15+ یا v26+** را نصب کنید.');
    expect(html).toContain(
      `<strong>${ltr('v22.22.3+')}، ${ltr('v24.15+')} یا ${ltr('v26+')}</strong>`,
    );
  });

  it('isolates the scoped package in a link without modifying its URL', () => {
    const html = render(
      'برای [مهاجرت از @nestjs/axios](/guide#axios) اقدام کنید.',
    );
    expect(html).toContain(
      `<a href="/guide#axios">مهاجرت از ${ltr('&#64;nestjs/axios')}</a>`,
    );
  });

  it('keeps each term before a Persian comma together across inline markup', () => {
    const html =
      '<p>از <a href="/a">SQL Server</a>، <strong>Node.js</strong>، Query String، Route Parameterها و Headerها</p>';
    const result = isolateBidiLabels(html);
    expect(result).toBe(
      `<p>از <a href="/a">${ltr('SQL Server')}</a>، <strong>${ltr('Node.js')}</strong>، ${ltr('Query String')}، Route Parameterها و Headerها</p>`,
    );
    expect(isolateBidiLabels(result)).toBe(result);
  });

  it('wraps whole inline elements when a parenthesized phrase spans siblings', () => {
    const term = '<strong>Single Responsibility Principle</strong> (SRP)';
    const format = 'JSON (<a href="/docs">NDJSON</a>)';
    expect(isolateBidiLabels(`<p>اصل ${term} و قالب ${format}</p>`)).toBe(
      `<p>اصل ${ltr(term)} و قالب ${ltr(format)}</p>`,
    );
  });

  it('keeps heading IDs and prioritizes the enclosing phrase', () => {
    const label = 'Fastify (&#64;fastify/cookie)';
    const html = `<h4 id="fastify"><span>${label}</span></h4><p>کوکی</p>`;
    expect(isolateBidiLabels(html)).toBe(html.replace(label, ltr(label)));
  });

  it('preserves expressions, HTML attributes and the original entity offsets', () => {
    const html =
      '<p title="5%">هزینه {{ total + "50%" }} و &amp; &#64;scope/pkg با 2 KB</p>';
    expect(isolateBidiLabels(html)).toBe(
      html
        .replace('&#64;scope/pkg', ltr('&#64;scope/pkg'))
        .replace('2 KB', ltr('2 KB')),
    );
  });

  it.each([
    '<h4>CLI Plugins (SWC)</h4><p>Options</p><nav>ویرایش ترجمه</nav>',
    '<p>در <code>128 MiB</code> و <code>@nestjs/core</code></p>',
    '<div dir="ltr"><p>مقدار 10 ms</p></div>',
    '<p>مسیر https://example.org/@scope/pkg و /22.x و /v2.1+</p>',
    '<p>ایمیل user@example.org/path و فایل report22.x</p>',
    '<p>عبارت فارسی (همراه با Nest) و 12 ماه</p>',
    '<p>Test <strong>50%</strong></p>',
    '<p>متن <a routerLink="/docs">بخش AWS ECS</a> (Cluster)</p>',
    '<pre><code>زمان 40 ms</code></pre>',
  ])('leaves protected and incomplete matches unchanged: %s', html => {
    expect(isolateBidiLabels(html)).toBe(html);
  });
});
