(function () {
  'use strict';

  var Converter = window.Web2MDConverter;
  var HISTORY_KEY = 'web2md_history_v1';
  var THEME_KEY = 'web2md_theme_v1';

  var SAMPLE_HTML = [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="utf-8" />',
    '  <title>About Us | Acme Studio - Digital Growth Agency</title>',
    '  <meta name="description" content="Acme Studio helps growing businesses with SEO, performance marketing, and custom web development." />',
    '  <meta property="og:site_name" content="Acme Studio" />',
    '  <link rel="canonical" href="https://example.com/about" />',
    '  <script type="application/ld+json">{"@context":"https://schema.org","@type":"AboutPage","name":"About Acme Studio"}</script>',
    '</head>',
    '<body>',
    '  <header><nav><a href="/">Home</a> <a href="/about">About</a> <a href="/contact">Contact</a></nav></header>',
    '  <main>',
    '    <section>',
    '      <h1>Building Reliable Digital Products</h1>',
    '      <p>Acme Studio was founded to unify SEO, paid media, and engineering under one accountable team.</p>',
    '    </section>',
    '    <section>',
    '      <h2>Core Capabilities</h2>',
    '      <ul>',
    '        <li><strong>Technical SEO</strong>: Site architecture, Core Web Vitals, and structured schema markup.</li>',
    '        <li><strong>Web Engineering</strong>: Accessible, fast static and full-stack web apps.</li>',
    '      </ul>',
    '      <table>',
    '        <thead><tr><th>Service</th><th>Turnaround</th></tr></thead>',
    '        <tbody>',
    '          <tr><td>SEO Audit</td><td>5 Business Days</td></tr>',
    '          <tr><td>Landing Page</td><td>2 Weeks</td></tr>',
    '        </tbody>',
    '      </table>',
    '      <p><a href="/contact">Schedule a Consultation</a></p>',
    '    </section>',
    '  </main>',
    '  <footer><p>&copy; 2026 Acme Studio. All rights reserved.</p></footer>',
    '</body>',
    '</html>'
  ].join('\n');

  var state = {
    currentDoc: null,
    lastHtml: '',
    lastSourceUrl: '',
    lastMethod: 'Ready',
    batchResults: [],
    history: []
  };

  var el = {};

  function cacheElements() {
    el.themeToggleBtn = document.getElementById('themeToggleBtn');
    el.themeIconSun = document.getElementById('themeIconSun');
    el.themeIconMoon = document.getElementById('themeIconMoon');
    el.themeLabel = document.getElementById('themeLabel');

    el.formatGuideBtn = document.getElementById('formatGuideBtn');
    el.formatModal = document.getElementById('formatModal');
    el.closeFormatModalBtn = document.getElementById('closeFormatModalBtn');

    el.tabBtns = document.querySelectorAll('[data-input-tab]');
    el.tabPanels = {
      url: document.getElementById('panel-url'),
      html: document.getElementById('panel-html'),
      batch: document.getElementById('panel-batch')
    };

    el.urlForm = document.getElementById('urlForm');
    el.websiteUrlInput = document.getElementById('websiteUrlInput');
    el.clearUrlBtn = document.getElementById('clearUrlBtn');
    el.generateBtn = document.getElementById('generateBtn');
    el.generateSpinner = document.getElementById('generateSpinner');
    el.generateBtnText = document.getElementById('generateBtnText');
    el.exampleChips = document.querySelectorAll('.chip-btn[data-url]');

    el.pasteSourceUrl = document.getElementById('pasteSourceUrl');
    el.htmlFileInput = document.getElementById('htmlFileInput');
    el.rawHtmlInput = document.getElementById('rawHtmlInput');
    el.generateFromHtmlBtn = document.getElementById('generateFromHtmlBtn');
    el.loadSampleHtmlBtn = document.getElementById('loadSampleHtmlBtn');

    el.batchUrlsInput = document.getElementById('batchUrlsInput');
    el.runBatchBtn = document.getElementById('runBatchBtn');
    el.batchSpinner = document.getElementById('batchSpinner');
    el.runBatchBtnText = document.getElementById('runBatchBtnText');
    el.downloadBatchCombinedBtn = document.getElementById('downloadBatchCombinedBtn');
    el.batchProgressText = document.getElementById('batchProgressText');
    el.batchResultsList = document.getElementById('batchResultsList');

    el.fetchModeSelect = document.getElementById('fetchModeSelect');
    el.customProxyGroup = document.getElementById('customProxyGroup');
    el.customProxyInput = document.getElementById('customProxyInput');
    el.metaModeSelect = document.getElementById('metaModeSelect');
    el.headingShiftSelect = document.getElementById('headingShiftSelect');
    el.optCleanLayout = document.getElementById('optCleanLayout');
    el.optIncludeLinks = document.getElementById('optIncludeLinks');
    el.optIncludeTables = document.getElementById('optIncludeTables');
    el.optIncludeImages = document.getElementById('optIncludeImages');
    el.optionsHintText = document.getElementById('optionsHintText');

    el.statusBanner = document.getElementById('statusBanner');

    el.metaCard = document.getElementById('metaCard');
    el.metaGrid = document.getElementById('metaGrid');
    el.toggleMetaBodyBtn = document.getElementById('toggleMetaBodyBtn');
    el.metaTitle = document.getElementById('metaTitle');
    el.metaPageType = document.getElementById('metaPageType');
    el.metaOriginalUrl = document.getElementById('metaOriginalUrl');
    el.metaCanonicalUrl = document.getElementById('metaCanonicalUrl');
    el.metaSummary = document.getElementById('metaSummary');
    el.metaFilename = document.getElementById('metaFilename');

    el.outputFilenameBadge = document.getElementById('outputFilenameBadge');
    el.fetchSourceBadge = document.getElementById('fetchSourceBadge');
    el.statWords = document.getElementById('statWords');
    el.statLines = document.getElementById('statLines');
    el.statChars = document.getElementById('statChars');

    el.viewBtns = document.querySelectorAll('.view-btn[data-view]');
    el.outputWorkspace = document.getElementById('outputWorkspace');
    el.copyMdBtn = document.getElementById('copyMdBtn');
    el.copyMdBtnText = document.getElementById('copyMdBtnText');
    el.downloadMdBtn = document.getElementById('downloadMdBtn');
    el.markdownOutput = document.getElementById('markdownOutput');
    el.markdownPreview = document.getElementById('markdownPreview');

    el.historyCard = document.getElementById('historyCard');
    el.historyList = document.getElementById('historyList');
    el.clearHistoryBtn = document.getElementById('clearHistoryBtn');
  }

  function getOptions() {
    return {
      fetchMode: el.fetchModeSelect.value,
      customProxy: el.customProxyInput.value.trim(),
      metaMode: el.metaModeSelect.value,
      headingShift: el.headingShiftSelect.value,
      cleanLayout: el.optCleanLayout.checked,
      includeLinks: el.optIncludeLinks.checked,
      includeTables: el.optIncludeTables.checked,
      includeImages: el.optIncludeImages.checked
    };
  }

  function updateOptionsHint() {
    var modeMap = {
      auto: 'Auto Fetch',
      allorigins: 'AllOrigins Proxy',
      'jina-html': 'Jina HTML',
      'jina-reader': 'Jina Reader',
      direct: 'Direct Fetch',
      custom: 'Custom Proxy'
    };
    var metaMap = {
      strict: 'Strict Template',
      auto: 'Auto Blog Meta',
      rich: 'Rich Meta'
    };
    el.optionsHintText.textContent =
      (modeMap[el.fetchModeSelect.value] || 'Auto Fetch') +
      ' · ' +
      (metaMap[el.metaModeSelect.value] || 'Strict Template') +
      (el.optCleanLayout.checked ? ' · Clean Layout' : ' · Full Body');
  }

  function showStatus(message, type) {
    if (!message) {
      el.statusBanner.className = 'status-banner hidden';
      el.statusBanner.textContent = '';
      return;
    }
    el.statusBanner.className = 'status-banner ' + (type || 'info');
    el.statusBanner.textContent = message;
  }

  function setLoading(isLoading, statusMessage) {
    el.generateBtn.disabled = isLoading;
    el.websiteUrlInput.disabled = isLoading;
    if (isLoading) {
      el.generateSpinner.classList.remove('hidden');
      el.generateBtnText.textContent = 'Generating...';
      if (statusMessage) showStatus(statusMessage, 'info');
    } else {
      el.generateSpinner.classList.add('hidden');
      el.generateBtnText.textContent = 'Generate .md';
    }
  }

  async function fetchWithTimeout(url, options, timeoutMs) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = null;
    if (controller) {
      timer = setTimeout(function () {
        controller.abort();
      }, timeoutMs || 15000);
    }
    try {
      var fetchOpts = Object.assign({}, options || {}, {
        credentials: 'omit',
        signal: controller ? controller.signal : undefined
      });
      return await fetch(url, fetchOpts);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function decodeBase64DataUri(contents) {
    var match = contents.match(/^data:[^;]+;base64,(.+)$/i);
    if (!match) return contents;
    try {
      var binary = atob(match[1]);
      var bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new TextDecoder('utf-8').decode(bytes);
    } catch (_err) {
      return contents;
    }
  }

  function looksLikeHtml(text) {
    var sample = (text || '').trim().slice(0, 800).toLowerCase();
    return sample.includes('<!doctype html') || sample.includes('<html') || sample.includes('<body') || sample.includes('<head');
  }

  function detectBotChallenge(html) {
    var titleMatch = (html || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    var title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';
    if (/^(?:bot verification|just a moment\.{0,3}|attention required|access denied|checking your browser|security check|human verification|verify you are human|robot check|ddos-guard|403 forbidden|one more step)/i.test(title)) {
      return 'Bot verification / challenge page (' + title + ')';
    }
    if ((html || '').length < 18000) {
      if (/lsrecaptcha|cf-browser-verification|\/cdn-cgi\/challenge-platform|grecaptcha\.execute|Verifying that you are not a robot|Please enable cookies and reload/i.test(html)) {
        return 'Anti-bot challenge interstitial';
      }
    }
    return '';
  }

  function isEmptySpaShell(html) {
    var bodyMatch = (html || '').match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    var bodyHtml = bodyMatch ? bodyMatch[1] : html;
    var stripped = (bodyHtml || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return /<script\b/i.test(html || '') && stripped.length < 120;
  }

  async function tryDirectFetch(targetUrl, checkSpa) {
    var res = await fetchWithTimeout(targetUrl, { mode: 'cors' }, 5500);
    if (!res.ok) {
      throw new Error('HTTP ' + res.status);
    }
    var contentType = (res.headers.get('content-type') || '').toLowerCase();
    var text = await res.text();
    if (!text || text.trim().length < 20) {
      throw new Error('Empty response body');
    }
    if ((contentType.includes('text/markdown') || /\.md(?:$|\?)/i.test(targetUrl)) && !looksLikeHtml(text)) {
      return { kind: 'raw-markdown', text: text, method: 'Direct Markdown' };
    }
    var botReason = detectBotChallenge(text);
    if (botReason) throw new Error(botReason);
    if (checkSpa && looksLikeHtml(text) && isEmptySpaShell(text)) {
      throw new Error('JavaScript-rendered SPA shell');
    }
    return { kind: 'html', html: text, method: 'Direct Fetch' };
  }

  async function tryAllOriginsFetch(targetUrl, checkSpa) {
    var endpoint = 'https://api.allorigins.win/get?url=' + encodeURIComponent(targetUrl);
    var res = await fetchWithTimeout(endpoint, { mode: 'cors' }, 18000);
    if (!res.ok) {
      throw new Error('AllOrigins HTTP ' + res.status);
    }
    var data = await res.json();
    if (!data || !data.contents) {
      throw new Error('AllOrigins returned empty contents');
    }
    if (data.status && typeof data.status.http_code === 'number' && data.status.http_code >= 400) {
      throw new Error('Target returned HTTP ' + data.status.http_code);
    }
    var raw = decodeBase64DataUri(data.contents);
    if (!raw || raw.trim().length < 20) {
      throw new Error('Target returned empty content');
    }
    if (/\.md(?:$|\?)/i.test(targetUrl) && !looksLikeHtml(raw)) {
      return { kind: 'raw-markdown', text: raw, method: 'AllOrigins Proxy' };
    }
    var botReason = detectBotChallenge(raw);
    if (botReason) throw new Error(botReason);
    if (checkSpa && looksLikeHtml(raw) && isEmptySpaShell(raw)) {
      throw new Error('JavaScript-rendered SPA shell');
    }
    return { kind: 'html', html: raw, method: 'AllOrigins HTML' };
  }

  async function tryJinaHtmlFetch(targetUrl) {
    var endpoint = 'https://r.jina.ai/' + targetUrl;
    var res = await fetchWithTimeout(
      endpoint,
      {
        mode: 'cors',
        headers: { 'X-Return-Format': 'html' }
      },
      25000
    );
    if (!res.ok) {
      throw new Error('Jina HTML HTTP ' + res.status);
    }
    var html = await res.text();
    if (!html || !looksLikeHtml(html)) {
      throw new Error('Jina HTML did not return HTML');
    }
    var botReason = detectBotChallenge(html);
    if (botReason) throw new Error(botReason);
    return { kind: 'html', html: html, method: 'Jina Rendered HTML' };
  }

  async function tryJinaReaderFetch(targetUrl) {
    var endpoint = 'https://r.jina.ai/' + targetUrl;
    var res = await fetchWithTimeout(endpoint, { mode: 'cors' }, 25000);
    if (!res.ok) {
      throw new Error('Jina Reader HTTP ' + res.status);
    }
    var text = await res.text();
    if (!text || text.trim().length < 20) {
      throw new Error('Jina Reader returned empty text');
    }
    return { kind: 'jina-text', text: text, method: 'Jina Reader' };
  }

  async function tryCustomProxyFetch(targetUrl, template) {
    if (!template) {
      throw new Error('Please enter a Custom CORS Proxy URL template in Options.');
    }
    var encoded = encodeURIComponent(targetUrl);
    var endpoint = template.includes('{url}') ? template.replace(/\{url\}/g, encoded) : template + encoded;
    var res = await fetchWithTimeout(endpoint, { mode: 'cors' }, 18000);
    if (!res.ok) {
      throw new Error('Custom proxy HTTP ' + res.status);
    }
    var contentType = (res.headers.get('content-type') || '').toLowerCase();
    var text = await res.text();
    if (contentType.includes('application/json')) {
      try {
        var json = JSON.parse(text);
        if (json && typeof json.contents === 'string') {
          text = decodeBase64DataUri(json.contents);
        }
      } catch (_err) {
        // Use plain text if JSON parse fails
      }
    }
    if (!text || text.trim().length < 20) {
      throw new Error('Custom proxy returned empty response');
    }
    var botReason = detectBotChallenge(text);
    if (botReason) throw new Error(botReason);
    return { kind: 'html', html: text, method: 'Custom Proxy' };
  }

  async function fetchPageSource(targetUrl, mode, customProxy, onProgress) {
    var errors = [];
    var strategies = [];

    if (mode === 'direct') {
      strategies = [{ name: 'Direct browser fetch', fn: function () { return tryDirectFetch(targetUrl, false); } }];
    } else if (mode === 'allorigins') {
      strategies = [{ name: 'AllOrigins HTML proxy', fn: function () { return tryAllOriginsFetch(targetUrl, false); } }];
    } else if (mode === 'jina-html') {
      strategies = [{ name: 'Jina rendered HTML', fn: function () { return tryJinaHtmlFetch(targetUrl); } }];
    } else if (mode === 'jina-reader') {
      strategies = [{ name: 'Jina Reader fallback', fn: function () { return tryJinaReaderFetch(targetUrl); } }];
    } else if (mode === 'custom') {
      strategies = [{ name: 'Custom CORS proxy', fn: function () { return tryCustomProxyFetch(targetUrl, customProxy); } }];
    } else {
      strategies = [
        { name: 'Direct fetch', fn: function () { return tryDirectFetch(targetUrl, true); } },
        { name: 'AllOrigins HTML proxy', fn: function () { return tryAllOriginsFetch(targetUrl, true); } },
        { name: 'Jina rendered HTML', fn: function () { return tryJinaHtmlFetch(targetUrl); } },
        { name: 'Jina Reader fallback', fn: function () { return tryJinaReaderFetch(targetUrl); } }
      ];
    }

    for (var i = 0; i < strategies.length; i++) {
      var strat = strategies[i];
      if (onProgress) {
        onProgress('Fetching via ' + strat.name + '...');
      }
      try {
        return await strat.fn();
      } catch (err) {
        errors.push(strat.name + ': ' + (err && err.message ? err.message : 'failed'));
      }
    }

    throw new Error(
      'Unable to fetch webpage automatically (' +
        errors.join(' | ') +
        '). You can copy the page source (Ctrl+U) and use the "Paste HTML / Upload" tab.'
    );
  }

  function convertFetchedResultToDoc(result, sourceUrl, options) {
    if (result.kind === 'html') {
      state.lastHtml = result.html;
      state.lastSourceUrl = sourceUrl;
      return Converter.convertHtmlToDocument(result.html, sourceUrl, options);
    }

    if (result.kind === 'jina-text') {
      state.lastHtml = '';
      state.lastSourceUrl = sourceUrl;
      return Converter.convertJinaTextToDocument(result.text, sourceUrl, options);
    }

    // Raw markdown (.md URL fetched directly)
    state.lastHtml = '';
    state.lastSourceUrl = sourceUrl;
    var titleMatch = result.text.match(/^#\s+(.+)$/m);
    var title = titleMatch ? titleMatch[1].trim() : 'Markdown Document';
    return {
      meta: {
        title: title,
        originalUrl: sourceUrl,
        canonicalUrl: sourceUrl,
        pageType: 'Markdown source',
        summary: 'Imported directly from existing Markdown URL.',
        author: '',
        publishedOn: '',
        featuredImage: ''
      },
      contentMarkdown: result.text.trim(),
      markdown: result.text.trim() + '\n',
      filename: Converter.deriveFilename(sourceUrl, title)
    };
  }

  function ensureMdExtension(name) {
    var clean = (name || 'page.md')
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '-')
      .replace(/\s+/g, '-');
    if (!clean) clean = 'page.md';
    if (!/\.md$/i.test(clean)) clean += '.md';
    return clean;
  }

  function updateStatsAndPreview() {
    var md = el.markdownOutput.value || '';
    var trimmed = md.trim();
    var words = trimmed ? trimmed.split(/\s+/).length : 0;
    var lines = md ? md.split('\n').length : 0;
    var chars = md.length;

    el.statWords.textContent = words + ' word' + (words === 1 ? '' : 's');
    el.statLines.textContent = lines + ' line' + (lines === 1 ? '' : 's');
    el.statChars.textContent = chars + ' char' + (chars === 1 ? '' : 's');

    var hasOutput = Boolean(trimmed);
    el.copyMdBtn.disabled = !hasOutput;
    el.downloadMdBtn.disabled = !hasOutput;

    if (hasOutput) {
      el.markdownPreview.innerHTML = Converter.renderMarkdownPreview(md);
    } else {
      el.markdownPreview.innerHTML =
        '<div class="empty-state"><p>Enter any website URL above and click <strong>Generate .md</strong>.</p>' +
        '<p class="muted">The tool extracts title, summary, clean content, and canonical URL into the structured Markdown template.</p></div>';
    }
  }

  function applyDocumentToUI(docResult, methodLabel, shouldSaveHistory) {
    state.currentDoc = docResult;
    state.lastMethod = methodLabel || state.lastMethod;

    el.metaTitle.value = docResult.meta.title || '';
    el.metaPageType.value = docResult.meta.pageType || '';
    el.metaOriginalUrl.value = docResult.meta.originalUrl || '';
    el.metaCanonicalUrl.value = docResult.meta.canonicalUrl || '';
    el.metaSummary.value = docResult.meta.summary || '';
    el.metaFilename.value = ensureMdExtension(docResult.filename);

    el.outputFilenameBadge.textContent = el.metaFilename.value;
    el.fetchSourceBadge.textContent = state.lastMethod;
    el.metaCard.classList.remove('hidden');

    el.markdownOutput.value = docResult.markdown;
    updateStatsAndPreview();

    if (shouldSaveHistory) {
      saveHistoryEntry({
        title: docResult.meta.title,
        originalUrl: docResult.meta.originalUrl,
        filename: el.metaFilename.value,
        markdown: docResult.markdown,
        meta: docResult.meta,
        contentMarkdown: docResult.contentMarkdown,
        method: state.lastMethod,
        timestamp: Date.now()
      });
    }
  }

  function rebuildFromEditedMetadata() {
    if (!state.currentDoc) return;
    var updatedMeta = Object.assign({}, state.currentDoc.meta, {
      title: el.metaTitle.value.trim() || 'Untitled Page',
      pageType: el.metaPageType.value.trim() || 'Web page',
      originalUrl: el.metaOriginalUrl.value.trim(),
      canonicalUrl: el.metaCanonicalUrl.value.trim(),
      summary: el.metaSummary.value.trim()
    });
    state.currentDoc.meta = updatedMeta;
    state.currentDoc.filename = ensureMdExtension(el.metaFilename.value);
    el.outputFilenameBadge.textContent = state.currentDoc.filename;

    var rebuilt = Converter.buildDocumentMarkdown(
      updatedMeta,
      state.currentDoc.contentMarkdown,
      getOptions()
    );
    state.currentDoc.markdown = rebuilt;
    el.markdownOutput.value = rebuilt;
    updateStatsAndPreview();
  }

  function reconvertCachedHtmlIfAvailable() {
    if (!state.lastHtml) {
      if (state.currentDoc) {
        rebuildFromEditedMetadata();
      }
      return;
    }
    var docResult = Converter.convertHtmlToDocument(state.lastHtml, state.lastSourceUrl, getOptions());
    applyDocumentToUI(docResult, state.lastMethod, false);
  }

  async function handleUrlSubmit(event) {
    event.preventDefault();
    var normalized = Converter.normalizeUrlInput(el.websiteUrlInput.value);
    if (!normalized) {
      showStatus('Please enter a valid website URL (e.g. https://www.buzzspiremedia.com/about).', 'error');
      el.websiteUrlInput.focus();
      return;
    }

    el.websiteUrlInput.value = normalized;
    el.clearUrlBtn.classList.remove('hidden');

    var opts = getOptions();
    setLoading(true, 'Connecting to ' + normalized + '...');

    try {
      var fetched = await fetchPageSource(normalized, opts.fetchMode, opts.customProxy, function (msg) {
        showStatus(msg, 'info');
      });
      var docResult = convertFetchedResultToDoc(fetched, normalized, opts);
      applyDocumentToUI(docResult, fetched.method, true);
      showStatus('Generated ' + el.metaFilename.value + ' successfully via ' + fetched.method + '.', 'success');
    } catch (err) {
      showStatus(err.message || 'Failed to generate Markdown from this URL.', 'error');
    } finally {
      setLoading(false);
    }
  }

  function handlePasteHtmlGenerate() {
    var html = el.rawHtmlInput.value || '';
    if (!html.trim()) {
      showStatus('Please paste the page HTML source or choose an .html file first.', 'warning');
      el.rawHtmlInput.focus();
      return;
    }

    var sourceUrl = Converter.normalizeUrlInput(el.pasteSourceUrl.value) || 'https://example.com/page';
    var opts = getOptions();

    try {
      state.lastHtml = html;
      state.lastSourceUrl = sourceUrl;
      var docResult = Converter.convertHtmlToDocument(html, sourceUrl, opts);
      applyDocumentToUI(docResult, 'Pasted HTML', true);
      showStatus('Generated ' + el.metaFilename.value + ' from HTML source.', 'success');
    } catch (err) {
      showStatus('Could not parse HTML: ' + (err.message || 'Unknown error'), 'error');
    }
  }

  async function handleBatchGenerate() {
    var lines = (el.batchUrlsInput.value || '')
      .split(/\r?\n/)
      .map(function (l) { return Converter.normalizeUrlInput(l); })
      .filter(Boolean);

    // Deduplicate
    var uniqueUrls = [];
    lines.forEach(function (u) {
      if (uniqueUrls.indexOf(u) === -1) uniqueUrls.push(u);
    });

    if (uniqueUrls.length === 0) {
      showStatus('Enter at least one valid website URL (one per line) in Batch URLs.', 'warning');
      return;
    }
    if (uniqueUrls.length > 15) {
      uniqueUrls = uniqueUrls.slice(0, 15);
      showStatus('Processing the first 15 URLs to keep requests reliable.', 'warning');
    } else {
      showStatus('', '');
    }

    var opts = getOptions();
    state.batchResults = [];
    el.batchResultsList.innerHTML = '';
    el.batchResultsList.classList.remove('hidden');
    el.downloadBatchCombinedBtn.classList.add('hidden');
    el.runBatchBtn.disabled = true;
    el.batchSpinner.classList.remove('hidden');
    el.runBatchBtnText.textContent = 'Processing...';

    for (var i = 0; i < uniqueUrls.length; i++) {
      var targetUrl = uniqueUrls[i];
      el.batchProgressText.textContent = 'Processing ' + (i + 1) + ' of ' + uniqueUrls.length + '...';

      try {
        var fetched = await fetchPageSource(targetUrl, opts.fetchMode, opts.customProxy);
        var docResult = convertFetchedResultToDoc(fetched, targetUrl, opts);
        var item = {
          ok: true,
          url: targetUrl,
          method: fetched.method,
          docResult: docResult
        };
        state.batchResults.push(item);
        appendBatchRow(item);
        if (i === 0) {
          applyDocumentToUI(docResult, fetched.method, true);
        }
      } catch (err) {
        var failItem = {
          ok: false,
          url: targetUrl,
          error: err && err.message ? err.message : 'Fetch failed'
        };
        state.batchResults.push(failItem);
        appendBatchRow(failItem);
      }
    }

    var successCount = state.batchResults.filter(function (r) { return r.ok; }).length;
    el.batchProgressText.textContent = 'Completed: ' + successCount + '/' + uniqueUrls.length + ' generated.';
    if (successCount > 0) {
      el.downloadBatchCombinedBtn.classList.remove('hidden');
    }
    el.runBatchBtn.disabled = false;
    el.batchSpinner.classList.add('hidden');
    el.runBatchBtnText.textContent = 'Generate All .md Files';
  }

  function appendBatchRow(item) {
    var row = document.createElement('div');
    row.className = 'batch-row';

    var info = document.createElement('div');
    info.className = 'batch-row-info';

    var titleEl = document.createElement('div');
    titleEl.className = 'batch-row-title';
    titleEl.textContent = item.ok ? item.docResult.filename + ' — ' + item.docResult.meta.title : 'Failed';

    var urlEl = document.createElement('div');
    urlEl.className = 'batch-row-url';
    urlEl.textContent = item.ok ? item.url + ' (' + item.method + ')' : item.url + ' — ' + item.error;

    info.appendChild(titleEl);
    info.appendChild(urlEl);
    row.appendChild(info);

    var actions = document.createElement('div');
    actions.className = 'batch-row-actions';

    if (item.ok) {
      var loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'btn btn-ghost btn-sm';
      loadBtn.textContent = 'Preview';
      loadBtn.addEventListener('click', function () {
        applyDocumentToUI(item.docResult, item.method, false);
      });

      var dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'btn btn-secondary btn-sm';
      dlBtn.textContent = 'Download';
      dlBtn.addEventListener('click', function () {
        downloadTextFile(item.docResult.filename, item.docResult.markdown);
      });

      actions.appendChild(loadBtn);
      actions.appendChild(dlBtn);
    }

    row.appendChild(actions);
    el.batchResultsList.appendChild(row);
  }

  function downloadBatchCombined() {
    var okItems = state.batchResults.filter(function (r) { return r.ok; });
    if (okItems.length === 0) return;
    var combined = okItems
      .map(function (item) {
        return item.docResult.markdown.trim();
      })
      .join('\n\n---\n\n') + '\n';
    downloadTextFile('combined-pages.md', combined);
  }

  function downloadTextFile(filename, content) {
    var safeName = ensureMdExtension(filename);
    var blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  async function copyMarkdownToClipboard() {
    var text = el.markdownOutput.value;
    if (!text) return;

    var copied = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch (_err) {
        copied = false;
      }
    }

    if (!copied) {
      el.markdownOutput.select();
      try {
        copied = document.execCommand('copy');
      } catch (_err) {
        copied = false;
      }
      window.getSelection().removeAllRanges();
    }

    if (copied) {
      el.copyMdBtnText.textContent = 'Copied!';
      setTimeout(function () {
        el.copyMdBtnText.textContent = 'Copy .md';
      }, 1800);
    } else {
      showStatus('Clipboard permission blocked; please copy manually from the Markdown pane.', 'warning');
    }
  }

  function loadHistory() {
    try {
      var raw = localStorage.getItem(HISTORY_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      state.history = Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      state.history = [];
    }
    renderHistory();
  }

  function saveHistoryEntry(entry) {
    state.history = state.history.filter(function (item) {
      return item.originalUrl !== entry.originalUrl;
    });
    state.history.unshift(entry);
    if (state.history.length > 12) {
      state.history = state.history.slice(0, 12);
    }
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history));
    } catch (_err) {
      // Ignore storage quota errors
    }
    renderHistory();
  }

  function renderHistory() {
    if (!state.history || state.history.length === 0) {
      el.historyCard.classList.add('hidden');
      el.historyList.innerHTML = '';
      return;
    }
    el.historyCard.classList.remove('hidden');
    el.historyList.innerHTML = '';

    state.history.forEach(function (item) {
      var card = document.createElement('div');
      card.className = 'history-item';

      var title = document.createElement('div');
      title.className = 'history-item-title';
      title.textContent = item.filename + ' · ' + (item.title || 'Untitled');

      var url = document.createElement('div');
      url.className = 'history-item-url';
      url.textContent = item.originalUrl;

      var actions = document.createElement('div');
      actions.className = 'history-item-actions';

      var openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'btn btn-ghost btn-sm';
      openBtn.textContent = 'Open';
      openBtn.addEventListener('click', function () {
        state.lastHtml = '';
        state.lastSourceUrl = item.originalUrl;
        applyDocumentToUI(
          {
            meta: item.meta,
            contentMarkdown: item.contentMarkdown || '',
            markdown: item.markdown,
            filename: item.filename
          },
          item.method || 'History',
          false
        );
        showStatus('Loaded ' + item.filename + ' from recent history.', 'info');
      });

      var dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'btn btn-secondary btn-sm';
      dlBtn.textContent = 'Download';
      dlBtn.addEventListener('click', function () {
        downloadTextFile(item.filename, item.markdown);
      });

      actions.appendChild(openBtn);
      actions.appendChild(dlBtn);
      card.appendChild(title);
      card.appendChild(url);
      card.appendChild(actions);
      el.historyList.appendChild(card);
    });
  }

  function applyTheme(theme) {
    var chosen = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', chosen);
    if (chosen === 'dark') {
      el.themeIconSun.classList.remove('hidden');
      el.themeIconMoon.classList.add('hidden');
      el.themeLabel.textContent = 'Light';
    } else {
      el.themeIconSun.classList.add('hidden');
      el.themeIconMoon.classList.remove('hidden');
      el.themeLabel.textContent = 'Dark';
    }
    try {
      localStorage.setItem(THEME_KEY, chosen);
    } catch (_err) {
      // Ignore storage error
    }
  }

  function initTheme() {
    var saved = '';
    try {
      saved = localStorage.getItem(THEME_KEY) || '';
    } catch (_err) {
      saved = '';
    }
    if (!saved && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      saved = 'dark';
    }
    applyTheme(saved || 'light');
  }

  function bindEvents() {
    el.themeToggleBtn.addEventListener('click', function () {
      var current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    el.formatGuideBtn.addEventListener('click', function () {
      el.formatModal.classList.remove('hidden');
    });
    el.closeFormatModalBtn.addEventListener('click', function () {
      el.formatModal.classList.add('hidden');
    });
    el.formatModal.addEventListener('click', function (e) {
      if (e.target === el.formatModal) el.formatModal.classList.add('hidden');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !el.formatModal.classList.contains('hidden')) {
        el.formatModal.classList.add('hidden');
      }
    });

    el.tabBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-input-tab');
        el.tabBtns.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        Object.keys(el.tabPanels).forEach(function (key) {
          el.tabPanels[key].classList.toggle('active', key === target);
        });
        showStatus('', '');
      });
    });

    el.websiteUrlInput.addEventListener('input', function () {
      el.clearUrlBtn.classList.toggle('hidden', !el.websiteUrlInput.value);
    });
    el.clearUrlBtn.addEventListener('click', function () {
      el.websiteUrlInput.value = '';
      el.clearUrlBtn.classList.add('hidden');
      el.websiteUrlInput.focus();
    });

    el.exampleChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var url = chip.getAttribute('data-url');
        el.websiteUrlInput.value = url;
        el.clearUrlBtn.classList.remove('hidden');
        el.urlForm.requestSubmit();
      });
    });

    el.urlForm.addEventListener('submit', handleUrlSubmit);

    el.htmlFileInput.addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        el.rawHtmlInput.value = String(reader.result || '');
        if (!el.pasteSourceUrl.value) {
          el.pasteSourceUrl.value = 'https://example.com/' + file.name.replace(/\.html?$/i, '');
        }
        handlePasteHtmlGenerate();
      };
      reader.readAsText(file);
    });

    el.generateFromHtmlBtn.addEventListener('click', handlePasteHtmlGenerate);
    el.loadSampleHtmlBtn.addEventListener('click', function () {
      el.pasteSourceUrl.value = 'https://example.com/about';
      el.rawHtmlInput.value = SAMPLE_HTML;
      handlePasteHtmlGenerate();
    });

    el.runBatchBtn.addEventListener('click', handleBatchGenerate);
    el.downloadBatchCombinedBtn.addEventListener('click', downloadBatchCombined);

    el.fetchModeSelect.addEventListener('change', function () {
      el.customProxyGroup.classList.toggle('hidden', el.fetchModeSelect.value !== 'custom');
      updateOptionsHint();
    });

    [el.metaModeSelect, el.headingShiftSelect, el.optCleanLayout, el.optIncludeLinks, el.optIncludeTables, el.optIncludeImages].forEach(function (ctrl) {
      ctrl.addEventListener('change', function () {
        updateOptionsHint();
        reconvertCachedHtmlIfAvailable();
      });
    });

    el.toggleMetaBodyBtn.addEventListener('click', function () {
      var hidden = el.metaGrid.classList.toggle('hidden');
      el.toggleMetaBodyBtn.textContent = hidden ? 'Show Fields' : 'Hide Fields';
      el.toggleMetaBodyBtn.setAttribute('aria-expanded', hidden ? 'false' : 'true');
    });

    [el.metaTitle, el.metaPageType, el.metaOriginalUrl, el.metaCanonicalUrl, el.metaSummary, el.metaFilename].forEach(function (input) {
      input.addEventListener('input', rebuildFromEditedMetadata);
    });

    el.viewBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var view = btn.getAttribute('data-view');
        el.viewBtns.forEach(function (b) { b.classList.toggle('active', b === btn); });
        el.outputWorkspace.className = 'workspace view-' + view;
      });
    });

    el.markdownOutput.addEventListener('input', updateStatsAndPreview);
    el.copyMdBtn.addEventListener('click', copyMarkdownToClipboard);
    el.downloadMdBtn.addEventListener('click', function () {
      var name = el.metaFilename.value || el.outputFilenameBadge.textContent || 'page.md';
      downloadTextFile(name, el.markdownOutput.value);
    });

    el.clearHistoryBtn.addEventListener('click', function () {
      state.history = [];
      try {
        localStorage.removeItem(HISTORY_KEY);
      } catch (_err) {
        // Ignore
      }
      renderHistory();
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    cacheElements();
    initTheme();
    updateOptionsHint();
    loadHistory();
    bindEvents();
    updateStatsAndPreview();
  });
})();
