import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useIsBrowser from '@docusaurus/useIsBrowser';
import { useDoc } from '@docusaurus/plugin-content-docs/client';
import { useReader } from './ReaderPreferences';

const glyphs = {
  ai: <><circle cx="12" cy="12" r="3.2" /><path d="M12 3v3.4M12 17.6V21M3 12h3.4M17.6 12H21M5.7 5.7l2.4 2.4M15.9 15.9l2.4 2.4M18.3 5.7l-2.4 2.4M8.1 15.9l-2.4 2.4" /></>,
  chevron: <path d="m6 9.5 6 6 6-6" />,
  external: <><path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M18 14.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4.5" /></>,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M15 6.5A2.5 2.5 0 0 0 12.5 4H6a1 1 0 0 0-1 1v9" /></>,
  plug: <><path d="M9 3v5.5M15 3v5.5" /><path d="M6.5 8.5h11V12a5.5 5.5 0 0 1-11 0z" /><path d="M12 17.5V21" /></>,
  file: <><path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7z" /><path d="M14 3v4h4" /><path d="M9 13h6M9 17h4" /></>,
};

function Icon({ name }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{glyphs[name]}</svg>;
}

/**
 * Per-page AI actions beside the document title. The heading comes from the
 * Markdown body, so the actions are portaled into it; the menu reuses the
 * reader <dialog> pattern. Opt-in through `features.ai`, and the page's own
 * canonical Markdown is served from the original/ artifact mount.
 */
export default function AIButton() {
  const { config } = useReader();
  const { metadata } = useDoc();
  const { siteConfig } = useDocusaurusContext();
  const isBrowser = useIsBrowser();
  const dialog = useRef(null);
  const toggle = useRef(null);
  const timer = useRef(null);
  const [host, setHost] = useState(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const ai = config.features?.ai ? config.ai : null;
  const prefix = `${config.repository}/blob/${config.sourceBranch}/`;
  const source = metadata.editUrl?.startsWith(prefix) ? metadata.editUrl.slice(prefix.length) : '';
  const markdownURL = source ? config.baseUrl + config.paths.rawMount + '/' + source.split('/').map(encodeURIComponent).join('/') : null;
  useEffect(() => {
    if (!isBrowser) return undefined;
    const frame = window.requestAnimationFrame(() => setHost(
      document.querySelector('.theme-doc-markdown > header') ?? document.querySelector('.theme-doc-markdown > h1')?.parentElement ?? null));
    return () => window.cancelAnimationFrame(frame);
  }, [isBrowser, metadata.permalink]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!ai) return null;
  const pageURL = siteConfig.url + metadata.permalink;
  const prompt = encodeURIComponent(ai.prompt + pageURL);
  const mcp = encodeURIComponent(ai.mcpServer);
  const notify = message => {
    setStatus(message);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus(''), 1800);
  };
  const close = () => {
    dialog.current?.close();
    setStatus('');
  };
  const copy = async (value, shown) => {
    try {
      await navigator.clipboard.writeText(value);
      dialog.current?.close();
      toggle.current?.focus();
      notify(config.labels.aiCopied);
    } catch { notify(`${config.labels.aiCopyFailed} ${shown}`); }
  };
  const copyMarkdown = async () => {
    try {
      const response = await fetch(markdownURL);
      if (!response.ok) throw Error('Markdown unavailable');
      await copy(await response.text(), markdownURL);
    } catch { await copy(markdownURL, markdownURL); }
  };
  const show = event => {
    const rect = event.currentTarget.getBoundingClientRect();
    const menu = dialog.current;
    const below = window.innerHeight - rect.bottom - 8;
    menu.style.top = `${Math.round(rect.bottom + 8)}px`;
    menu.style.bottom = 'auto';
    menu.style.maxHeight = '';
    menu.showModal();
    const height = menu.offsetHeight;
    menu.style.left = `${Math.round(Math.min(Math.max(8, rect.right - menu.offsetWidth), window.innerWidth - menu.offsetWidth - 8))}px`;
    if (below < height) {
      const placeAbove = rect.top - 8 > below;
      if (placeAbove) {
        menu.style.top = 'auto';
        menu.style.bottom = `${Math.round(window.innerHeight - rect.top + 8)}px`;
      }
      menu.style.maxHeight = `${Math.round(Math.max(180, placeAbove ? rect.top - 16 : below))}px`;
    }
    setOpen(true);
    setStatus('');
  };
  const arrow = event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const items = [...event.currentTarget.querySelectorAll('a, button')];
    const next = items.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1);
    items[(next + items.length) % items.length]?.focus();
  };
  const trigger = <span className="ai-actions">
    <a className="reader-button ai-primary" href={ai.claude + prompt} target="_blank" rel="noopener noreferrer"><Icon name="ai" />{config.labels.aiOpen}</a>
    <button ref={toggle} type="button" className="reader-button ai-toggle" aria-label={config.labels.aiMore} aria-haspopup="dialog" aria-expanded={open} onClick={show}><Icon name="chevron" /></button>
    {status ? <span className="ai-toast" role="status">{status}</span> : null}
  </span>;
  const item = (key, { label, icon, href, run }) => <li key={key}>{href
    ? <a href={href} target="_blank" rel="noopener noreferrer" onClick={close}><Icon name={icon} />{label}</a>
    : <button type="button" onClick={run}><Icon name={icon} />{label}</button>}</li>;
  const menu = <dialog ref={dialog} className="reader-dialog ai-menu" aria-label={config.labels.aiMore} onKeyDown={arrow}
      onClick={event => { if (event.target === dialog.current) close(); }} onClose={() => setOpen(false)}>
    <ul className="ai-items">
      {item('claude', { label: config.labels.aiOpen, icon: 'ai', href: ai.claude + prompt })}
      {item('chatgpt', { label: config.labels.aiChatGPT, icon: 'external', href: ai.chatgpt + prompt })}
      <li className="ai-separator" aria-hidden="true" />
      {item('cursor', { label: config.labels.aiCursor, icon: 'plug', href: ai.cursor + mcp })}
      {item('vscode', { label: config.labels.aiVSCode, icon: 'plug', href: ai.vscode + mcp })}
      <li className="ai-separator" aria-hidden="true" />
      {item('mcp', { label: config.labels.aiCopyMCP, icon: 'copy', run: () => copy(ai.mcpServer, ai.mcpServer) })}
      {markdownURL ? item('markdown', { label: config.labels.aiCopyMarkdown, icon: 'copy', run: copyMarkdown }) : null}
      {markdownURL ? item('view', { label: config.labels.aiViewMarkdown, icon: 'file', href: markdownURL }) : null}
    </ul>
  </dialog>;
  return <>{host ? createPortal(trigger, host) : null}{isBrowser ? createPortal(menu, document.body) : null}</>;
}
