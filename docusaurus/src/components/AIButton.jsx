import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useIsBrowser from '@docusaurus/useIsBrowser';
import { useDoc } from '@docusaurus/plugin-content-docs/client';
import { useReader } from './ReaderPreferences';
import printDocumentationPage from './printDocumentationPage';

// Brand marks, from simple-icons (CC0); the products own their logos.
const marks = {
  claude: 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z',
  chatgpt: 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z',
  cursor: 'M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23',
  vscode: 'M23.15 2.587L18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.942-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352zm-5.146 14.861L10.826 12l7.178-5.448v10.896z',
};

const glyphs = {
  chevron: <path d="m6 9.5 6 6 6-6" />,
  back: <path d="m14 6-6 6 6 6" />,
  next: <path d="m10 6 6 6-6 6" />,
  external: <><path d="M7 17 17 7" /><path d="M9 7h8v8" /></>,
  layers: <><path d="m12 3 8.5 4.6-8.5 4.6L3.5 7.6 12 3Z" /><path d="m3.5 12.3 8.5 4.6 8.5-4.6" /><path d="m3.5 16.6 8.5 4.6 8.5-4.6" /></>,
  page: <><path d="M14.5 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V6.5z" /><path d="M14 3v4h4" /></>,
  terminal: <><rect x="3" y="4.5" width="18" height="15" rx="2.5" /><path d="m7.5 10.5 2.2 2.2-2.2 2.2" /><path d="M12.5 15.2h4" /></>,
};

const clientIcons = {
  antigravity: 'antigravity.svg',
  n8n: 'n8n.svg',
  paperclip: 'paperclip.svg',
  ollama: 'ollama.svg',
  openclaw: 'openclaw.svg',
  hermes: 'hermes.png',
  llama: 'llama.svg',
  gemini: 'gemini.svg',
  windsurf: 'windsurf.svg',
};

function Mark({ name }) {
  const { config } = useReader();
  const asset = clientIcons[name];
  if (asset) return <img className="ai-logo" src={config.baseUrl + 'mcp-clients/' + asset} alt="" />;
  return <svg className="ai-logo" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={marks[name]} /></svg>;
}

function Icon({ name }) {
  return <svg className="ai-glyph" viewBox="0 0 24 24" aria-hidden="true">{glyphs[name]}</svg>;
}

/**
 * Per-page AI actions beside the document title. The heading comes from the
 * Markdown body, so the actions are portaled into it; the menu reuses the
 * reader <dialog> pattern, and the page's own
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
  const printing = useRef(false);
  const [host, setHost] = useState(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [moreClients, setMoreClients] = useState(false);
  const [setup, setSetup] = useState(null);
  const setupFocus = useRef(null);
  const previousItem = useRef(null);
  const ai = config.ai;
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
  useEffect(() => {
    if (setup) setupFocus.current?.focus();
    else if (open && previousItem.current) {
      const items = dialog.current.querySelectorAll('[data-ai-item]');
      Array.from(items).find(item => item.dataset.aiItem === previousItem.current)?.focus();
    } else if (open && moreClients) setupFocus.current?.focus();
  }, [setup, open, moreClients]);
  const pageURL = siteConfig.url + metadata.permalink;
  // Claude reads the page's Markdown so it answers from the source, not the rendered page.
  const absolute = value => /^https?:/i.test(value ?? '') ? value : siteConfig.url + value;
  const prompt = name => encodeURIComponent(ai.prompt.replace('{url}', absolute(name === 'claude' ? (markdownURL ?? pageURL) : pageURL)));
  const { endpoint, name: serverName } = config.mcp;
  const quotedEndpoint = endpoint ? "'" + endpoint.replaceAll("'", "'\\''") + "'" : '';
  const vsCodeSettings = JSON.stringify({ servers: { [serverName]: { type: 'http', url: endpoint } } }, null, 2);
  const vsCodeLink = 'vscode:mcp/install?' + encodeURIComponent(JSON.stringify({ name: serverName, type: 'http', url: endpoint }));
  const cursorLink = endpoint && isBrowser ? 'https://cursor.com/install-mcp?' + new URLSearchParams({
    name: serverName, config: window.btoa(JSON.stringify({ url: endpoint })),
  }) : null;
  const serverUrlSettings = JSON.stringify({ mcpServers: { [serverName]: { serverUrl: endpoint } } }, null, 2);
  const clients = [
    { label: 'Claude', note: config.labels.aiClaudeNote, mark: 'claude', href: ai.claude + prompt('claude') },
    { label: 'Claude Code', mark: 'claude', instruction: 'Run this command in a terminal.', code: `claude mcp add --transport http ${serverName} ${quotedEndpoint}` },
    { label: 'Claude Desktop', mark: 'claude', instruction: 'In Settings → Connectors, add a custom connector and paste this URL.', code: endpoint },
    { label: config.labels.aiChatGPT, note: config.labels.aiChatGPTNote, mark: 'chatgpt', href: ai.chatgpt + prompt('chatgpt') },
    { label: 'ChatGPT MCP', note: 'Connect the GCScript DSL tools to ChatGPT', mark: 'chatgpt',
      instruction: 'In ChatGPT Plugins, choose Add custom MCP server and paste this URL. Your plan and workspace must allow custom MCP servers.',
      code: endpoint, link: 'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt', linkLabel: 'ChatGPT MCP setup' },
    { label: 'Codex', mark: 'chatgpt', instruction: 'Run this command in a terminal.', code: `codex mcp add ${serverName} --url ${quotedEndpoint}` },
    { label: 'VS Code', note: 'Install with VS Code or configure mcp.json', mark: 'vscode',
      instruction: 'Open the native installer, or add this server to .vscode/mcp.json. Merge the entry into any existing servers.',
      code: vsCodeSettings, link: vsCodeLink, linkLabel: 'Open native VS Code installer' },
  ];
  const additionalClients = endpoint ? [
    ...(cursorLink ? [{ label: config.labels.aiCursor, note: config.labels.aiCursorNote, mark: 'cursor', href: cursorLink }] : []),
    { label: 'Gemini CLI', mark: 'gemini', instruction: 'Run this command in a terminal.', code: `gemini mcp add --transport http ${serverName} ${quotedEndpoint}` },
    { label: 'Antigravity', mark: 'antigravity', instruction: 'Open MCP Servers → Manage MCP Servers → View raw config. Merge this entry into mcp_config.json.',
      code: serverUrlSettings, link: 'https://antigravity.google/docs/mcp/', linkLabel: 'Antigravity MCP documentation' },
    { label: 'Windsurf', mark: 'windsurf', instruction: 'Merge this entry into mcp_config.json.', code: serverUrlSettings },
    { label: 'Paperclip', mark: 'paperclip', instruction: 'Go to Connectors → Add → MCP server URL. Paste this URL, then select Continue and Check link. Save the connector and share it with the agents that need it.',
      code: endpoint, link: 'https://docs.paperclip.ing/connectors/custom-mcp-servers/', linkLabel: 'Paperclip custom MCP documentation' },
    { label: 'n8n', mark: 'n8n', instruction: 'Attach an MCP Client Tool node to your AI Agent. Set Server Transport to HTTP Streamable and Authentication to None, then paste this URL into Endpoint.',
      code: endpoint, link: 'https://docs.n8n.io/integrations/builtin/cluster-nodes/sub-nodes/n8n-nodes-langchain.toolmcp/', linkLabel: 'n8n MCP Client Tool documentation' },
    { label: 'llama.cpp Web UI', mark: 'llama', instruction: 'Open Settings → Manage MCP servers. Add a remote server using Streamable HTTP and paste this URL.',
      code: endpoint, link: 'https://github.com/ggml-org/llama.cpp/blob/master/ui/apps/chat/README.md', linkLabel: 'llama.cpp Web UI documentation' },
    { label: 'Ollama', mark: 'ollama', note: 'Use Ollama models through OpenClaw',
      instruction: 'Launch OpenClaw with your Ollama model, then use the OpenClaw entry in this menu to add the MCP server.',
      code: 'ollama launch openclaw', link: 'https://docs.ollama.com/integrations/openclaw', linkLabel: 'Ollama integration guide' },
    { label: 'OpenClaw', mark: 'openclaw', instruction: 'Merge this entry into your OpenClaw configuration.',
      code: JSON.stringify({ mcp: { servers: { [serverName]: { url: endpoint, transport: 'streamable-http' } } } }, null, 2),
      link: 'https://docs.openclaw.ai/tools/mcp', linkLabel: 'OpenClaw MCP documentation' },
    { label: 'Hermes Agent', mark: 'hermes', instruction: 'Merge this entry into ~/.hermes/config.yaml, then start a new session.',
      code: `mcp_servers:\n  ${serverName}:\n    url: ${JSON.stringify(endpoint)}`,
      link: 'https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/features/mcp.md', linkLabel: 'Hermes MCP documentation' },
  ] : [];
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
  const printPage = async () => {
    if (printing.current) return;
    printing.current = true;
    close();
    try {
      await printDocumentationPage(metadata.permalink);
    } catch {
      notify('Could not open the PDF print view. Reload the page and try again.');
    } finally {
      printing.current = false;
    }
  };
  const show = event => {
    const rect = event.currentTarget.getBoundingClientRect();
    const menu = dialog.current;
    const below = window.innerHeight - rect.bottom - 16;
    const above = rect.top - 16;
    menu.style.top = `${Math.round(rect.bottom + 8)}px`;
    menu.style.bottom = 'auto';
    menu.style.maxHeight = '';
    menu.showModal();
    const height = menu.offsetHeight;
    menu.style.left = `${Math.round(Math.min(Math.max(8, rect.right - menu.offsetWidth), window.innerWidth - menu.offsetWidth - 8))}px`;
    const placeAbove = below < height && above > below;
    if (placeAbove) {
      menu.style.top = 'auto';
      menu.style.bottom = `${Math.round(window.innerHeight - rect.top + 8)}px`;
    }
    menu.style.maxHeight = `${Math.round(Math.max(0, placeAbove ? above : below))}px`;
    setOpen(true);
    setStatus('');
  };
  const arrow = event => {
    if (setup || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const items = Array.from(event.currentTarget.querySelectorAll('a, button'));
    const next = items.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1);
    items[(next + items.length) % items.length]?.focus();
  };
  const trigger = <span className="ai-actions">
    <a className="reader-button ai-primary" href={ai.claude + prompt('claude')} target="_blank" rel="noopener noreferrer"><Mark name="claude" />{config.labels.aiOpen}</a>
    <button ref={toggle} type="button" className="reader-button ai-toggle" aria-label={config.labels.aiMore} aria-haspopup="dialog" aria-expanded={open} onClick={show}><Icon name="chevron" /></button>
    {status ? <span className="ai-toast" role="status">{status}</span> : null}
  </span>;
  const row = ({ label, note, mark, icon, arrow }) => <>
    <span className="ai-mark">{mark ? <Mark name={mark} /> : <Icon name={icon} />}</span>
    <span className="ai-copy"><span className="ai-title">{label}{arrow ? <Icon name="external" /> : null}</span>
      {note ? <span className="ai-note">{note}</span> : null}</span>
  </>;
  const item = (key, content) => <li key={key}>{content.href
    ? <a href={content.href} download={content.download || undefined} target={content.download ? undefined : "_blank"} rel="noopener noreferrer" onClick={close}>{row({ ...content, arrow: true })}</a>
    : <button type="button" ref={content.focusRef} data-ai-item={key} onClick={content.run}>{row(content)}</button>}</li>;
  const clientItem = client => item(client.label, { ...client,
    run: () => { previousItem.current = client.label; setSetup(client); } });
  const closeMenu = () => {
    setOpen(false);
    setSetup(null);
    setMoreClients(false);
    previousItem.current = null;
  };
  const menu = <dialog ref={dialog} className="reader-dialog ai-menu" aria-label={config.labels.aiMore} onKeyDown={arrow}
      onClick={event => { if (event.target === dialog.current) close(); }} onClose={closeMenu}>
    {setup ? <section className="ai-setup">
      <button ref={setupFocus} type="button" className="reader-button" onClick={() => setSetup(null)}>Back</button>
      <h2>{setup.label}</h2>
      <p>{setup.instruction}</p>
      {setup.link ? <p><a href={setup.link}>{setup.linkLabel}</a></p> : null}
      <pre><code>{setup.code}</code></pre>
      <button type="button" className="reader-button" onClick={() => copy(setup.code, setup.code)}>Copy</button>
    </section> : moreClients ? <ul className="ai-items" aria-label="More options">
      {item('back', { label: 'Back', icon: 'back', focusRef: setupFocus,
        run: () => { previousItem.current = 'more-clients'; setMoreClients(false); } })}
      {additionalClients.map(clientItem)}
      {item('index', { label: 'Download documentation index', icon: 'page', href: config.baseUrl + config.llms.index, download: true })}
      {item('full', { label: 'Download full documentation', icon: 'page', href: config.baseUrl + config.llms.full, download: true })}
    </ul> : <ul className="ai-items">
      {clients.filter(client => client.href || endpoint).map(clientItem)}
      {item('more-clients', { label: 'More options', icon: 'next',
        run: () => { previousItem.current = null; setMoreClients(true); } })}
      {endpoint ? <li aria-hidden="true" className="ai-separator" /> : null}
      {endpoint ? item('mcp', { label: config.labels.aiCopyMCP, note: config.labels.aiCopyMCPNote, icon: 'layers', run: () => copy(endpoint, endpoint) }) : null}
      {markdownURL ? item('markdown', { label: config.labels.aiCopyMarkdown, note: config.labels.aiCopyMarkdownNote, icon: 'page', run: copyMarkdown }) : null}
      {markdownURL ? item('view', { label: config.labels.aiViewMarkdown, note: config.labels.aiViewNote, icon: 'terminal', href: markdownURL }) : null}
      {item('pdf', { label: 'Download page as PDF', note: 'Save as PDF in your browser’s print dialog', icon: 'page', run: printPage })}
    </ul>}
  </dialog>;
  return <>{host ? createPortal(trigger, host) : null}{isBrowser ? createPortal(menu, document.body) : null}</>;
}
