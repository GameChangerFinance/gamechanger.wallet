const printStyles = `
  @page { margin: 16mm; }
  body { color: #17191c; font: 11pt/1.5 system-ui, sans-serif; margin: 0; }
  h1, h2, h3, h4 { line-height: 1.2; break-after: avoid; }
  h1 { font-size: 23pt; }
  a { color: #174575; overflow-wrap: anywhere; }
  .hash-link { display: none; }
  img { max-width: 100%; height: auto; }
  pre {
    background: #fff !important;
    border: 1px solid #d6dbe0;
    border-radius: 4px;
    padding: 8pt;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  code { font: 9pt ui-monospace, monospace; }
  pre, pre * { color: #17191c !important; }
  table { border-collapse: collapse; width: 100%; overflow-wrap: anywhere; }
  th, td { border: 1px solid #d6dbe0; padding: 4pt; text-align: left; }
  tr, img { break-inside: avoid; }
  blockquote { border-left: 2px solid #aab4bf; margin-left: 0; padding-left: 10pt; }
`;

export default async function printDocumentationPage(permalink) {
  const url = new URL(permalink, window.location.origin);
  if (url.origin !== window.location.origin) throw Error('Invalid documentation page.');
  const response = await fetch(url, { mode: 'same-origin' });
  if (!response.ok) throw Error('Documentation page unavailable.');
  // Docusaurus renders native code blocks in static HTML. An inert template
  // lets us extract them without hydrating the page or loading any frames.
  const template = document.createElement('template');
  template.innerHTML = await response.text();
  const article = template.content.querySelector('.theme-doc-markdown');
  if (!article) throw Error('Documentation content unavailable.');
  article.querySelectorAll(
    'iframe, frame, object, embed, script, style, link, meta, base, form, button, audio, video, .studio-example, .runnable-actions',
  ).forEach(element => element.remove());
  for (const link of article.querySelectorAll('a[href]')) {
    const href = link.getAttribute('href');
    if (href.startsWith('#')) continue;
    try {
      const target = new URL(href, response.url);
      if (['https:', 'http:', 'mailto:'].includes(target.protocol)) {
        link.href = target.href;
        continue;
      }
    } catch {
      // Malformed URLs are kept as plain text.
    }
    link.removeAttribute('href');
  }
  article.querySelectorAll('details').forEach(details => { details.open = true; });
  for (const image of article.querySelectorAll('img')) {
    image.removeAttribute('loading');
    image.referrerPolicy = 'no-referrer';
  }

  const printable = document.implementation.createHTMLDocument(article.querySelector('h1')?.textContent.trim() || 'GameChanger documentation');
  printable.documentElement.lang = document.documentElement.lang || 'en';
  const policy = printable.createElement('meta');
  policy.httpEquiv = 'Content-Security-Policy';
  policy.content = "default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src 'self' https: data:; base-uri 'none'";
  const style = printable.createElement('style');
  style.textContent = printStyles;
  printable.head.prepend(policy);
  printable.head.append(style);
  printable.body.append(article);

  const frame = document.createElement('iframe');
  frame.title = printable.title;
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
  frame.srcdoc = '<!doctype html>' + printable.documentElement.outerHTML;
  const ready = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
  document.body.append(frame);
  try {
    await ready;
    if (!frame.contentDocument?.querySelector('.theme-doc-markdown')) throw Error('Print view unavailable.');
    frame.contentWindow.addEventListener('afterprint', () => frame.remove(), { once: true });
    frame.contentWindow.focus();
    frame.contentWindow.print();
  } catch (error) {
    frame.remove();
    throw error;
  }
}
