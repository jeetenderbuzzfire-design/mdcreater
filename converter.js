(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Web2MDConverter = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var NOISE_SELECTORS = [
    'script',
    'style',
    'noscript',
    'template',
    'iframe',
    'svg',
    'canvas',
    'video',
    'audio',
    'object',
    'embed',
    '[hidden]',
    '[aria-hidden="true"]',
    '.sr-only',
    '.visually-hidden',
    '.skip-link',
    '[role="dialog"]',
    '[role="alertdialog"]',
    '[id*="cookie" i]',
    '[class*="cookie" i]',
    '[id*="consent" i]',
    '[class*="consent" i]',
    '[id*="chatbot" i]',
    '[class*="chatbot" i]',
    '[id*="floating" i]',
    '[class*="sticky-bar" i]'
  ];

  var BLOCK_TAGS = new Set([
    'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'DD', 'DETAILS', 'DIALOG',
    'DIV', 'DL', 'DT', 'FIELDSET', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'FORM',
    'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'HGROUP', 'HR', 'LI',
    'MAIN', 'NAV', 'OL', 'P', 'PRE', 'SECTION', 'SUMMARY', 'TABLE', 'UL'
  ]);

  var GENERIC_PAGE_TITLES = new Set([
    'about', 'about us', 'contact', 'contact us', 'home', 'homepage',
    'services', 'our services', 'plans', 'our plans', 'pricing',
    'career', 'careers', 'blog', 'case studies', 'faq', 'faqs',
    'privacy policy', 'terms of service', 'terms and conditions'
  ]);

  function normalizeWhitespace(str) {
    return (str || '')
      .replace(/\u00A0/g, ' ')
      .replace(/[\t\r\n]+/g, ' ')
      .replace(/ {2,}/g, ' ');
  }

  function normalizeUrlInput(rawUrl) {
    var trimmed = (rawUrl || '').trim();
    if (!trimmed) return '';
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
      trimmed = 'https://' + trimmed;
    }
    try {
      var parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return '';
      }
      return parsed.href;
    } catch (_err) {
      return '';
    }
  }

  function resolveUrl(href, baseUrl) {
    var raw = (href || '').trim();
    if (!raw || raw === '#' || /^javascript:/i.test(raw) || /^data:/i.test(raw)) {
      return '';
    }
    if (/^(mailto:|tel:)/i.test(raw)) {
      return raw;
    }
    if (!baseUrl) return raw;
    try {
      return new URL(raw, baseUrl).href;
    } catch (_err) {
      return raw;
    }
  }

  function deriveFilename(urlStr, fallbackTitle) {
    var slug = '';
    if (urlStr) {
      try {
        var u = new URL(urlStr);
        var segments = u.pathname.split('/').filter(Boolean);
        if (segments.length > 0) {
          slug = segments[segments.length - 1].replace(/\.(html?|php|aspx?|md)$/i, '');
        } else {
          slug = u.hostname.replace(/^www\./i, '').replace(/\./g, '-');
        }
      } catch (_err) {
        slug = '';
      }
    }
    if (!slug && fallbackTitle) {
      slug = fallbackTitle;
    }
    slug = (slug || 'page')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);

    return (slug || 'page') + '.md';
  }

  function extractJsonLdNodes(doc) {
    var nodes = [];
    var scripts = doc.querySelectorAll('script[type="application/ld+json"]');
    for (var i = 0; i < scripts.length; i++) {
      var raw = (scripts[i].textContent || '').trim();
      if (!raw) continue;
      try {
        var parsed = JSON.parse(raw);
        collectJsonLd(parsed, nodes);
      } catch (_err) {
        // Ignore malformed JSON-LD blocks
      }
    }
    return nodes;
  }

  function collectJsonLd(item, out) {
    if (!item) return;
    if (Array.isArray(item)) {
      for (var i = 0; i < item.length; i++) collectJsonLd(item[i], out);
      return;
    }
    if (typeof item === 'object') {
      out.push(item);
      if (Array.isArray(item['@graph'])) {
        collectJsonLd(item['@graph'], out);
      }
    }
  }

  function getMetaContent(doc, selectors) {
    for (var i = 0; i < selectors.length; i++) {
      var el = doc.querySelector(selectors[i]);
      if (el) {
        var val = (el.getAttribute('content') || el.getAttribute('href') || '').trim();
        if (val) return val;
      }
    }
    return '';
  }

  function cleanPageTitle(rawTitle, siteName, h1Text) {
    var title = normalizeWhitespace(rawTitle).trim();
    var cleanSite = normalizeWhitespace(siteName).trim();

    if (!title && h1Text) return normalizeWhitespace(h1Text).trim();
    if (!title) return 'Untitled Page';

    var separators = [' | ', ' — ', ' – ', ' :: ', ' · '];
    var leftPart = title;
    var rightPart = '';

    for (var i = 0; i < separators.length; i++) {
      var idx = title.indexOf(separators[i]);
      if (idx > 0) {
        leftPart = title.slice(0, idx).trim();
        rightPart = title.slice(idx + separators[i].length).trim();
        break;
      }
    }

    if (leftPart === title && title.includes(' - ')) {
      var dashIdx = title.lastIndexOf(' - ');
      if (dashIdx > 0) {
        var possibleRight = title.slice(dashIdx + 3).trim();
        if (cleanSite && possibleRight.toLowerCase().includes(cleanSite.toLowerCase())) {
          leftPart = title.slice(0, dashIdx).trim();
          rightPart = possibleRight;
        }
      }
    }

    var lowerLeft = leftPart.toLowerCase();
    if (cleanSite && GENERIC_PAGE_TITLES.has(lowerLeft)) {
      if (lowerLeft === 'about' || lowerLeft === 'about us') {
        return 'About ' + cleanSite;
      }
      if (lowerLeft === 'contact' || lowerLeft === 'contact us') {
        return 'Contact ' + cleanSite;
      }
      if (lowerLeft === 'career' || lowerLeft === 'careers') {
        return 'Career at ' + cleanSite;
      }
      if (lowerLeft === 'home' || lowerLeft === 'homepage') {
        return cleanSite + (rightPart && rightPart.toLowerCase() !== cleanSite.toLowerCase() ? ' — ' + rightPart : '');
      }
      return leftPart + ' — ' + cleanSite;
    }

    if (cleanSite && lowerLeft === cleanSite.toLowerCase() && h1Text && h1Text.length > cleanSite.length) {
      return leftPart + ' — ' + normalizeWhitespace(h1Text).trim();
    }

    return leftPart || title;
  }

  function inferPageType(doc, sourceUrl, jsonLdNodes) {
    var ldTypes = [];
    for (var i = 0; i < jsonLdNodes.length; i++) {
      var t = jsonLdNodes[i]['@type'];
      if (Array.isArray(t)) {
        for (var j = 0; j < t.length; j++) ldTypes.push(String(t[j]).toLowerCase());
      } else if (t) {
        ldTypes.push(String(t).toLowerCase());
      }
    }

    if (ldTypes.indexOf('aboutpage') !== -1) return 'Company information';
    if (ldTypes.indexOf('contactpage') !== -1) return 'Contact and business enquiries';
    if (ldTypes.indexOf('blogposting') !== -1 || ldTypes.indexOf('newsarticle') !== -1 || ldTypes.indexOf('article') !== -1) {
      return 'Blog';
    }
    if (ldTypes.indexOf('product') !== -1) return 'Product information';
    if (ldTypes.indexOf('faqpage') !== -1) return 'Frequently asked questions';
    if (ldTypes.indexOf('collectionpage') !== -1) return 'Listing & directory';

    var path = '';
    if (sourceUrl) {
      try {
        path = new URL(sourceUrl).pathname.toLowerCase();
      } catch (_err) {
        path = sourceUrl.toLowerCase();
      }
    }

    if (/\/(about|about-us|company|who-we-are)\b/.test(path)) return 'Company information';
    if (/\/(contact|contact-us|enquiry|inquiry|support)\b/.test(path)) return 'Contact and business enquiries';
    if (/\/(blog|blogs|article|articles|news|insights|journal)\//.test(path)) return 'Blog';
    if (/\/(blog|blogs|news|insights)\/?$/.test(path)) return 'Blog listing';
    if (/\/(case-stud|portfolio|work)\b/.test(path)) return 'Case study';
    if (/\/(plan|plans|our-plans|pricing|packages)\b/.test(path)) return 'Pricing & plans';
    if (/\/(career|careers|jobs|hiring)\b/.test(path)) return 'Careers & hiring';
    if (/\/(docs|documentation|guide|reference|api)\b/.test(path)) return 'Documentation';
    if (/\/(privacy|terms|cookie|policy|legal|disclaimer|refund)\b/.test(path)) return 'Legal & policy';
    if (/\/(service|services|solution|solutions|agency)\b/.test(path)) return 'Service information';
    if (/\/(product|products|shop|store)\b/.test(path)) return 'Product information';
    if (path === '' || path === '/') return 'Homepage / Website overview';

    var ogType = getMetaContent(doc, ['meta[property="og:type"]']).toLowerCase();
    if (ogType === 'article') return 'Blog';
    if (ogType === 'product') return 'Product information';

    if (ldTypes.indexOf('service') !== -1) return 'Service information';
    return 'Web page';
  }

  function extractPageMetadata(doc, sourceUrl, contentMarkdown) {
    var jsonLdNodes = extractJsonLdNodes(doc);
    var siteName = getMetaContent(doc, [
      'meta[property="og:site_name"]',
      'meta[name="application-name"]'
    ]);

    if (!siteName) {
      for (var i = 0; i < jsonLdNodes.length; i++) {
        var n = jsonLdNodes[i];
        if ((n['@type'] === 'Organization' || n['@type'] === 'WebSite') && n.name) {
          siteName = String(n.name);
          break;
        }
      }
    }

    var rawTitle = getMetaContent(doc, [
      'meta[property="og:title"]',
      'meta[name="twitter:title"]'
    ]);
    var docTitleEl = doc.querySelector('title');
    if (!rawTitle && docTitleEl) {
      rawTitle = docTitleEl.textContent || '';
    }

    var h1El = doc.querySelector('main h1, article h1, h1');
    var h1Text = h1El ? normalizeWhitespace(h1El.textContent || '').trim() : '';

    var title = cleanPageTitle(rawTitle, siteName, h1Text);

    var canonicalRaw = getMetaContent(doc, [
      'link[rel="canonical"]',
      'meta[property="og:url"]'
    ]);
    if (!canonicalRaw) {
      for (var k = 0; k < jsonLdNodes.length; k++) {
        if (jsonLdNodes[k]['@type'] && /Page|Article|Product/i.test(String(jsonLdNodes[k]['@type'])) && jsonLdNodes[k].url) {
          canonicalRaw = String(jsonLdNodes[k].url);
          break;
        }
      }
    }

    var baseForUrls = resolveUrl(canonicalRaw, sourceUrl) || sourceUrl || '';
    var originalUrl = sourceUrl || baseForUrls;
    var canonicalUrl = resolveUrl(canonicalRaw, originalUrl) || stripUrlHash(originalUrl);

    var summary = getMetaContent(doc, [
      'meta[name="description"]',
      'meta[property="og:description"]',
      'meta[name="twitter:description"]'
    ]);

    if (!summary) {
      for (var m = 0; m < jsonLdNodes.length; m++) {
        if (jsonLdNodes[m].description && /Page|Article|Product|Service/i.test(String(jsonLdNodes[m]['@type'] || ''))) {
          summary = String(jsonLdNodes[m].description);
          break;
        }
      }
    }

    summary = normalizeWhitespace(summary).trim();
    if (!summary && contentMarkdown) {
      summary = deriveSummaryFromMarkdown(contentMarkdown, title);
    }

    var pageType = inferPageType(doc, originalUrl, jsonLdNodes);

    var author = getMetaContent(doc, ['meta[name="author"]', 'meta[property="article:author"]']);
    var publishedOn = getMetaContent(doc, [
      'meta[property="article:published_time"]',
      'meta[name="publish-date"]',
      'meta[name="date"]'
    ]);
    var featuredImage = resolveUrl(
      getMetaContent(doc, ['meta[property="og:image"]', 'meta[name="twitter:image"]']),
      originalUrl
    );

    for (var j = 0; j < jsonLdNodes.length; j++) {
      var node = jsonLdNodes[j];
      if (!author && node.author) {
        if (typeof node.author === 'string') author = node.author;
        else if (node.author.name) author = String(node.author.name);
      }
      if (!publishedOn && node.datePublished) {
        publishedOn = String(node.datePublished);
      }
    }

    if (publishedOn) {
      publishedOn = formatHumanDate(publishedOn);
    }

    return {
      title: title,
      originalUrl: originalUrl || canonicalUrl || 'https://example.com',
      canonicalUrl: canonicalUrl || originalUrl || 'https://example.com',
      pageType: pageType,
      summary: summary || 'Summary unavailable for this page.',
      author: normalizeWhitespace(author).trim(),
      publishedOn: normalizeWhitespace(publishedOn).trim(),
      featuredImage: featuredImage,
      siteName: siteName
    };
  }

  function stripUrlHash(url) {
    if (!url) return '';
    try {
      var u = new URL(url);
      u.hash = '';
      return u.href;
    } catch (_err) {
      return url.split('#')[0];
    }
  }

  function formatHumanDate(dateStr) {
    var trimmed = (dateStr || '').trim();
    if (!trimmed) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      var d = new Date(trimmed);
      if (!isNaN(d.getTime())) {
        try {
          return d.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          });
        } catch (_err) {
          return trimmed.slice(0, 10);
        }
      }
    }
    return trimmed;
  }

  function deriveSummaryFromMarkdown(md, title) {
    var lines = (md || '').split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (/^#{1,6}\s/.test(line)) continue;
      if (/^[-*+]\s/.test(line)) continue;
      if (/^\d+\.\s/.test(line)) continue;
      if (/^\|/.test(line)) continue;
      if (/^!\[/.test(line)) continue;
      if (title && line.toLowerCase() === title.toLowerCase()) continue;
      var plain = line
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/[*_`~]/g, '')
        .trim();
      if (plain.length >= 45) {
        return plain.length > 320 ? plain.slice(0, 317).trim() + '...' : plain;
      }
    }
    return '';
  }

  function isHiddenElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.hasAttribute('hidden')) return true;
    if ((el.getAttribute('aria-hidden') || '').toLowerCase() === 'true') return true;
    var style = (el.getAttribute('style') || '').replace(/\s+/g, '').toLowerCase();
    if (style.includes('display:none') || style.includes('visibility:hidden')) {
      return true;
    }
    return false;
  }

  function findMainContentRoot(doc, cleanLayout) {
    var sourceRoot = null;
    if (cleanLayout) {
      var mainEl = doc.querySelector('main');
      if (mainEl && normalizeWhitespace(mainEl.textContent).trim().length > 40) {
        sourceRoot = mainEl;
      }
      if (!sourceRoot) {
        var articles = doc.querySelectorAll('article');
        if (articles.length === 1 && normalizeWhitespace(articles[0].textContent).trim().length > 40) {
          sourceRoot = articles[0];
        }
      }
      if (!sourceRoot) {
        var roleMain = doc.querySelector('[role="main"]');
        if (roleMain && normalizeWhitespace(roleMain.textContent).trim().length > 40) {
          sourceRoot = roleMain;
        }
      }
    }

    if (!sourceRoot) {
      sourceRoot = doc.body || doc.documentElement;
    }

    var clone = sourceRoot.cloneNode(true);

    // Always remove non-visual or script noise
    var noise = clone.querySelectorAll(NOISE_SELECTORS.join(','));
    for (var i = 0; i < noise.length; i++) {
      noise[i].remove();
    }

    // Remove inline-hidden elements missed by attribute selector
    var allEls = clone.querySelectorAll('[style]');
    for (var s = 0; s < allEls.length; s++) {
      if (isHiddenElement(allEls[s])) {
        allEls[s].remove();
      }
    }

    if (cleanLayout) {
      var chrome = clone.querySelectorAll('nav, footer, aside, [role="navigation"], [role="banner"], [role="contentinfo"]');
      for (var c = 0; c < chrome.length; c++) {
        chrome[c].remove();
      }

      // Remove <header> elements that are NOT inside an <article>
      var headers = clone.querySelectorAll('header');
      for (var h = 0; h < headers.length; h++) {
        if (!headers[h].closest('article')) {
          headers[h].remove();
        }
      }
    }

    return clone;
  }

  function smartJoinInline(parts) {
    var out = '';
    for (var i = 0; i < parts.length; i++) {
      var chunk = parts[i];
      if (!chunk) continue;
      if (!out) {
        out = chunk;
        continue;
      }
      var lastChar = out.slice(-1);
      var firstChar = chunk.charAt(0);
      var lastIsSpace = /\s/.test(lastChar);
      var firstIsSpace = /\s/.test(firstChar);
      var firstIsClosingPunct = /^[,.;:!?)\]]/.test(firstChar);
      var lastIsOpening = /[(\[]$/.test(lastChar);

      if (!lastIsSpace && !firstIsSpace && !firstIsClosingPunct && !lastIsOpening) {
        // Insert a space between adjacent inline spans/buttons/badges (e.g. "Director" + "Marketing Consultant")
        var lastIsWordish = /[A-Za-z0-9)\]*`"]/.test(lastChar);
        var firstIsWordish = /[A-Za-z0-9(\[*`"₹$€£+]/.test(firstChar);
        if (lastIsWordish && firstIsWordish) {
          out += ' ';
        }
      }
      out += chunk;
    }
    return out;
  }

  function hasBlockChild(el) {
    for (var i = 0; i < el.children.length; i++) {
      var child = el.children[i];
      if (BLOCK_TAGS.has(child.tagName) || hasBlockChild(child)) {
        return true;
      }
    }
    return false;
  }

  function convertInlineChildren(node, ctx) {
    var parts = [];
    var children = node.childNodes;
    for (var i = 0; i < children.length; i++) {
      var child = children[i];
      var res = convertInlineNode(child, ctx);
      if (res) parts.push(res);
    }
    return smartJoinInline(parts);
  }

  function convertInlineNode(node, ctx) {
    if (!node) return '';
    if (node.nodeType === 3) {
      return normalizeWhitespace(node.nodeValue || '');
    }
    if (node.nodeType !== 1) return '';

    var tag = node.tagName;
    if (tag === 'BR') return '  \n';
    if (tag === 'HR') return '\n---\n';

    if (tag === 'IMG') {
      if (!ctx.includeImages) return '';
      var src = resolveUrl(
        node.getAttribute('src') || node.getAttribute('data-src') || '',
        ctx.baseUrl
      );
      if (!src) return '';
      var alt = normalizeWhitespace(node.getAttribute('alt') || '').trim().replace(/[\[\]]/g, '');
      return '![' + alt + '](' + src + ')';
    }

    if (tag === 'CODE') {
      var codeText = (node.textContent || '').replace(/\n+/g, ' ').trim();
      if (!codeText) return '';
      var fence = codeText.includes('`') ? '``' : '`';
      return fence + codeText + fence;
    }

    if (tag === 'SELECT') {
      var opts = Array.from(node.querySelectorAll('option'))
        .map(function (opt) { return normalizeWhitespace(opt.textContent || '').trim(); })
        .filter(function (txt, idx) {
          if (!txt) return false;
          if (idx === 0 && /^(select|choose|--)/i.test(txt)) return false;
          return true;
        });
      return opts.length ? '(' + opts.join(' | ') + ')' : '';
    }

    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      return '';
    }

    if (tag === 'STRONG' || tag === 'B') {
      var boldInner = convertInlineChildren(node, ctx).trim();
      return boldInner ? '**' + boldInner + '**' : '';
    }

    if (tag === 'EM' || tag === 'I') {
      var emInner = convertInlineChildren(node, ctx).trim();
      return emInner ? '*' + emInner + '*' : '';
    }

    if (tag === 'DEL' || tag === 'S') {
      var delInner = convertInlineChildren(node, ctx).trim();
      return delInner ? '~~' + delInner + '~~' : '';
    }

    if (tag === 'A') {
      var linkText = convertInlineChildren(node, ctx).trim();
      if (!linkText) {
        linkText = normalizeWhitespace(node.getAttribute('aria-label') || node.getAttribute('title') || '').trim();
      }
      if (!linkText) return '';
      if (!ctx.includeLinks) return linkText;
      var href = resolveUrl(node.getAttribute('href'), ctx.baseUrl);
      if (!href) return linkText;
      var safeLabel = linkText.replace(/\[/g, '\\[').replace(/\]/g, '\\]');
      return '[' + safeLabel + '](' + href + ')';
    }

    return convertInlineChildren(node, ctx);
  }

  function extractInlineParagraph(node, ctx) {
    return convertInlineChildren(node, ctx)
      .replace(/ *\n */g, '\n')
      .replace(/ {2,}/g, ' ')
      .trim();
  }

  function convertList(listEl, ctx, depth) {
    var ordered = listEl.tagName === 'OL';
    var lines = [];
    var counter = parseInt(listEl.getAttribute('start') || '1', 10);
    if (isNaN(counter)) counter = 1;
    var indent = '  '.repeat(depth);

    for (var i = 0; i < listEl.children.length; i++) {
      var child = listEl.children[i];
      if (child.tagName !== 'LI') continue;

      var nestedLists = [];
      var inlineParts = [];

      for (var c = 0; c < child.childNodes.length; c++) {
        var sub = child.childNodes[c];
        if (sub.nodeType === 1 && (sub.tagName === 'UL' || sub.tagName === 'OL')) {
          nestedLists.push(sub);
        } else if (sub.nodeType === 1 && BLOCK_TAGS.has(sub.tagName)) {
          var subText = extractInlineParagraph(sub, ctx);
          if (subText) inlineParts.push(subText);
        } else {
          var inlineRes = convertInlineNode(sub, ctx);
          if (inlineRes) inlineParts.push(inlineRes);
        }
      }

      var itemText = smartJoinInline(inlineParts).replace(/\n+/g, ' ').replace(/ {2,}/g, ' ').trim();
      var prefix = ordered ? counter + '. ' : '- ';
      if (itemText) {
        lines.push(indent + prefix + itemText);
        counter++;
      } else if (nestedLists.length > 0) {
        lines.push(indent + prefix);
        counter++;
      }

      for (var n = 0; n < nestedLists.length; n++) {
        var subMd = convertList(nestedLists[n], ctx, depth + 1);
        if (subMd) lines.push(subMd);
      }
    }

    return lines.join('\n');
  }

  function convertTable(tableEl, ctx) {
    if (!ctx.includeTables) {
      return normalizeWhitespace(tableEl.textContent || '').trim();
    }
    var rows = Array.from(tableEl.querySelectorAll('tr'));
    if (rows.length === 0) return '';

    var matrix = [];
    var hasExplicitHeader = Boolean(tableEl.querySelector('thead th, tr:first-child th'));

    for (var r = 0; r < rows.length; r++) {
      var cells = Array.from(rows[r].children).filter(function (el) {
        return el.tagName === 'TH' || el.tagName === 'TD';
      });
      if (cells.length === 0) continue;
      var rowVals = cells.map(function (cell) {
        return extractInlineParagraph(cell, ctx)
          .replace(/\n+/g, ' ')
          .replace(/\|/g, '\\|')
          .trim();
      });
      matrix.push(rowVals);
    }

    if (matrix.length === 0) return '';
    var colCount = matrix.reduce(function (max, row) {
      return Math.max(max, row.length);
    }, 0);
    if (colCount === 0) return '';

    function padRow(row) {
      var out = [];
      for (var c = 0; c < colCount; c++) {
        out.push(row[c] || '');
      }
      return '| ' + out.join(' | ') + ' |';
    }

    var lines = [];
    lines.push(padRow(matrix[0]));
    lines.push('| ' + Array(colCount).fill('---').join(' | ') + ' |');

    var startIdx = hasExplicitHeader || matrix.length > 1 ? 1 : 1;
    for (var idx = startIdx; idx < matrix.length; idx++) {
      lines.push(padRow(matrix[idx]));
    }
    return lines.join('\n');
  }

  function convertCodeBlock(preEl) {
    var codeEl = preEl.querySelector('code');
    var target = codeEl || preEl;
    var className = (target.getAttribute('class') || '') + ' ' + (preEl.getAttribute('class') || '');
    var langMatch = className.match(/(?:language-|lang-)([a-zA-Z0-9_+-]+)/);
    var lang = langMatch ? langMatch[1] : '';
    var text = (target.textContent || '').replace(/\r\n/g, '\n').replace(/\n+$/, '');
    if (!text.trim()) return '';
    return '```' + lang + '\n' + text + '\n```';
  }

  function convertBlockAnchor(anchorEl, ctx) {
    var href = resolveUrl(anchorEl.getAttribute('href'), ctx.baseUrl);
    var blocks = [];
    convertChildrenToBlocks(anchorEl, ctx, blocks);
    if (!href || !ctx.includeLinks || blocks.length === 0) {
      return blocks;
    }

    // Attach the URL to the first heading in the card if available
    var linked = false;
    for (var i = 0; i < blocks.length; i++) {
      var hMatch = blocks[i].match(/^(#{1,6})\s+(.+)$/);
      if (hMatch && !hMatch[2].includes('](')) {
        blocks[i] = hMatch[1] + ' [' + hMatch[2] + '](' + href + ')';
        linked = true;
        break;
      }
    }
    if (!linked) {
      // Single-line CTA anchor wrapping button or div
      if (blocks.length === 1 && !blocks[0].includes('\n') && !blocks[0].includes('](')) {
        var safeText = blocks[0].replace(/\[/g, '\\[').replace(/\]/g, '\\]');
        blocks[0] = '[' + safeText + '](' + href + ')';
      }
    }
    return blocks;
  }

  function convertChildrenToBlocks(container, ctx, blocks) {
    var children = container.childNodes;
    var inlineBuffer = [];

    function flushInlineBuffer() {
      if (inlineBuffer.length === 0) return;
      var text = smartJoinInline(inlineBuffer).replace(/ *\n */g, '\n').replace(/ {2,}/g, ' ').trim();
      inlineBuffer = [];
      if (text) blocks.push(text);
    }

    for (var i = 0; i < children.length; i++) {
      var node = children[i];
      if (node.nodeType === 3) {
        var t = normalizeWhitespace(node.nodeValue || '');
        if (t.trim() || inlineBuffer.length > 0) {
          inlineBuffer.push(t);
        }
        continue;
      }
      if (node.nodeType !== 1) continue;

      var tag = node.tagName;

      // Anchor wrapping block elements (e.g., card links or <a><button>CTA</button></a>)
      if (tag === 'A' && hasBlockChild(node)) {
        flushInlineBuffer();
        var anchorBlocks = convertBlockAnchor(node, ctx);
        for (var a = 0; a < anchorBlocks.length; a++) {
          blocks.push(anchorBlocks[a]);
        }
        continue;
      }

      if (!BLOCK_TAGS.has(tag)) {
        var inlineStr = convertInlineNode(node, ctx);
        if (inlineStr) inlineBuffer.push(inlineStr);
        continue;
      }

      flushInlineBuffer();

      if (/^H[1-6]$/.test(tag)) {
        var level = parseInt(tag.charAt(1), 10);
        if (ctx.headingShift === 'demote') {
          level = Math.min(6, level + 2);
        }
        var headingText = extractInlineParagraph(node, ctx).replace(/\n+/g, ' ').trim();
        if (headingText) {
          blocks.push('#'.repeat(level) + ' ' + headingText);
        }
        continue;
      }

      if (tag === 'HR') {
        blocks.push('---');
        continue;
      }

      if (tag === 'PRE') {
        var codeMd = convertCodeBlock(node);
        if (codeMd) blocks.push(codeMd);
        continue;
      }

      if (tag === 'UL' || tag === 'OL') {
        var listMd = convertList(node, ctx, 0);
        if (listMd) blocks.push(listMd);
        continue;
      }

      if (tag === 'TABLE') {
        var tableMd = convertTable(node, ctx);
        if (tableMd) blocks.push(tableMd);
        continue;
      }

      if (tag === 'BLOCKQUOTE') {
        var quoteBlocks = [];
        convertChildrenToBlocks(node, ctx, quoteBlocks);
        if (quoteBlocks.length > 0) {
          var quoted = quoteBlocks
            .join('\n\n')
            .split('\n')
            .map(function (line) {
              return line.trim() ? '> ' + line : '>';
            })
            .join('\n');
          blocks.push(quoted);
        }
        continue;
      }

      if (tag === 'P' || tag === 'SUMMARY' || tag === 'FIGCAPTION') {
        var pText = extractInlineParagraph(node, ctx);
        if (pText) blocks.push(pText);
        continue;
      }

      // Generic container (DIV, SECTION, ARTICLE, HEADER, MAIN, FORM, FIGURE, DETAILS...)
      convertChildrenToBlocks(node, ctx, blocks);
    }

    flushInlineBuffer();
  }

  function domToMarkdown(rootEl, baseUrl, options) {
    var ctx = {
      baseUrl: baseUrl || '',
      includeLinks: options.includeLinks !== false,
      includeTables: options.includeTables !== false,
      includeImages: Boolean(options.includeImages),
      headingShift: options.headingShift || 'preserve'
    };

    var blocks = [];
    convertChildrenToBlocks(rootEl, ctx, blocks);

    return blocks
      .map(function (b) {
        return b.replace(/[ \t]+$/gm, '').trim();
      })
      .filter(Boolean)
      .join('\n\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function buildDocumentMarkdown(meta, contentMarkdown, options) {
    var opts = options || {};
    var metaMode = opts.metaMode || 'strict';
    var isBlog = /blog|article|case study/i.test(meta.pageType || '');
    var includeRich = metaMode === 'rich' || (metaMode === 'auto' && isBlog);

    var lines = [];
    lines.push('# ' + (meta.title || 'Untitled Page').trim());
    lines.push('');
    lines.push('* Original page: ' + (meta.originalUrl || '').trim());
    lines.push('* Page type: ' + (meta.pageType || 'Web page').trim());

    if (includeRich) {
      if (meta.publishedOn) lines.push('* Published on: ' + meta.publishedOn);
      if (meta.author) lines.push('* Author: ' + meta.author);
      if (meta.featuredImage) lines.push('* Featured Image: ' + meta.featuredImage);
    }

    lines.push('');
    lines.push('## Summary');
    lines.push('');
    lines.push((meta.summary || 'No summary provided.').trim());
    lines.push('');
    lines.push('## Content');
    lines.push('');
    lines.push((contentMarkdown || '_No main textual content extracted._').trim());
    lines.push('');
    lines.push('## Canonical URL');
    lines.push('');
    lines.push((meta.canonicalUrl || meta.originalUrl || '').trim());
    lines.push('');

    return lines.join('\n').replace(/\n{3,}/g, '\n\n');
  }

  function convertHtmlToDocument(htmlString, sourceUrl, options) {
    var opts = options || {};
    var normalizedUrl = normalizeUrlInput(sourceUrl) || (sourceUrl || '').trim();

    if (typeof DOMParser === 'undefined') {
      throw new Error('DOMParser is required in this environment.');
    }

    var parser = new DOMParser();
    var doc = parser.parseFromString(htmlString || '', 'text/html');

    var cleanLayout = opts.cleanLayout !== false;
    var rootEl = findMainContentRoot(doc, cleanLayout);
    var preliminaryMeta = extractPageMetadata(doc, normalizedUrl, '');
    var baseForUrls = preliminaryMeta.canonicalUrl || normalizedUrl;

    var contentMarkdown = domToMarkdown(rootEl, baseForUrls, opts);
    var meta = extractPageMetadata(doc, normalizedUrl, contentMarkdown);
    var filename = deriveFilename(meta.originalUrl || meta.canonicalUrl, meta.title);
    var markdown = buildDocumentMarkdown(meta, contentMarkdown, opts);

    return {
      meta: meta,
      contentMarkdown: contentMarkdown,
      markdown: markdown,
      filename: filename
    };
  }

  function convertJinaTextToDocument(jinaText, sourceUrl, options) {
    var opts = options || {};
    var normalizedUrl = normalizeUrlInput(sourceUrl) || (sourceUrl || '').trim();
    var text = (jinaText || '').replace(/\r\n/g, '\n');

    var titleMatch = text.match(/^Title:\s*(.+)$/m);
    var urlMatch = text.match(/^URL Source:\s*(.+)$/m);
    var mdSplit = text.split(/^Markdown Content:\s*\n/m);

    var rawTitle = titleMatch ? titleMatch[1].trim() : '';
    var extractedUrl = urlMatch ? urlMatch[1].trim() : normalizedUrl;
    var content = mdSplit.length > 1 ? mdSplit.slice(1).join('\n').trim() : text.trim();

    if (opts.includeImages === false) {
      content = content.replace(/!\[[^\]]*\]\([^)]+\)\n*/g, '');
    }
    if (opts.includeLinks === false) {
      content = content.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    }

    content = content.replace(/\n{3,}/g, '\n\n').trim();

    var cleanTitle = cleanPageTitle(rawTitle, '', '');
    var summary = deriveSummaryFromMarkdown(content, cleanTitle) || 'Generated from webpage content.';
    var pageType = inferPageType({ querySelector: function () { return null; } }, extractedUrl, []);

    var meta = {
      title: cleanTitle,
      originalUrl: normalizedUrl || extractedUrl,
      canonicalUrl: stripUrlHash(extractedUrl || normalizedUrl),
      pageType: pageType,
      summary: summary,
      author: '',
      publishedOn: '',
      featuredImage: '',
      siteName: ''
    };

    var filename = deriveFilename(meta.originalUrl, meta.title);
    var markdown = buildDocumentMarkdown(meta, content, opts);

    return {
      meta: meta,
      contentMarkdown: content,
      markdown: markdown,
      filename: filename
    };
  }

  // Safe Markdown-to-HTML renderer (escapes HTML first to prevent XSS)
  function escapeHtml(str) {
    return (str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInlineMarkdownHtml(escapedLine) {
    var html = escapedLine;
    var codeTokens = [];
    // Protect inline code spans from bold/italic/link replacements
    html = html.replace(/`([^`]+)`/g, function (_m, inner) {
      var idx = codeTokens.length;
      codeTokens.push('<code>' + inner + '</code>');
      return '\u0000CODE' + idx + '\u0000';
    });
    // Images ![alt](url)
    html = html.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, '<img src="$2" alt="$1" loading="lazy" />');
    // Links [text](url) including escaped brackets
    html = html.replace(/\[((?:\\.|[^\]])+)\]\(((?:https?:\/\/|mailto:|tel:)[^\s)]+)\)/g, function (_m, label, href) {
      var cleanLabel = label.replace(/\\([\[\]])/g, '$1');
      return '<a href="' + href + '" target="_blank" rel="noopener noreferrer">' + cleanLabel + '</a>';
    });
    // Bold
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // Italic
    html = html.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    // Strikethrough
    html = html.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    // Restore inline code spans
    html = html.replace(/\u0000CODE(\d+)\u0000/g, function (_m, idx) {
      return codeTokens[Number(idx)] || '';
    });
    return html;
  }

  function renderMarkdownPreview(markdownText) {
    var lines = (markdownText || '').replace(/\r\n/g, '\n').split('\n');
    var out = [];
    var i = 0;

    while (i < lines.length) {
      var line = lines[i];
      var trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Fenced code block
      if (/^```/.test(trimmed)) {
        var lang = trimmed.slice(3).trim();
        var codeLines = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i].trim())) {
          codeLines.push(escapeHtml(lines[i]));
          i++;
        }
        i++; // skip closing fence
        out.push('<pre><code' + (lang ? ' class="language-' + escapeHtml(lang) + '"' : '') + '>' + codeLines.join('\n') + '</code></pre>');
        continue;
      }

      // Horizontal rule
      if (/^([-*_]){3,}$/.test(trimmed)) {
        out.push('<hr />');
        i++;
        continue;
      }

      // Headings
      var hMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
      if (hMatch) {
        var lvl = hMatch[1].length;
        out.push('<h' + lvl + '>' + formatInlineMarkdownHtml(escapeHtml(hMatch[2])) + '</h' + lvl + '>');
        i++;
        continue;
      }

      // Blockquote
      if (/^>\s?/.test(trimmed)) {
        var quoteLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          quoteLines.push(formatInlineMarkdownHtml(escapeHtml(lines[i].trim().replace(/^>\s?/, ''))));
          i++;
        }
        out.push('<blockquote><p>' + quoteLines.join('<br />') + '</p></blockquote>');
        continue;
      }

      // Table
      if (/^\|.+\|$/.test(trimmed) && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1].trim())) {
        var headerCells = trimmed.slice(1, -1).split('|').map(function (c) {
          return '<th>' + formatInlineMarkdownHtml(escapeHtml(c.trim())) + '</th>';
        }).join('');
        i += 2; // skip header and separator
        var bodyRows = [];
        while (i < lines.length && /^\|.+\|$/.test(lines[i].trim())) {
          var cells = lines[i].trim().slice(1, -1).split('|').map(function (c) {
            return '<td>' + formatInlineMarkdownHtml(escapeHtml(c.trim())) + '</td>';
          }).join('');
          bodyRows.push('<tr>' + cells + '</tr>');
          i++;
        }
        out.push('<table><thead><tr>' + headerCells + '</tr></thead><tbody>' + bodyRows.join('') + '</tbody></table>');
        continue;
      }

      // Unordered list
      if (/^[-*+]\s+/.test(trimmed)) {
        var ulItems = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          var itemContent = lines[i].trim().replace(/^[-*+]\s+/, '');
          ulItems.push('<li>' + formatInlineMarkdownHtml(escapeHtml(itemContent)) + '</li>');
          i++;
        }
        out.push('<ul>' + ulItems.join('') + '</ul>');
        continue;
      }

      // Ordered list
      if (/^\d+\.\s+/.test(trimmed)) {
        var olItems = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          var olContent = lines[i].trim().replace(/^\d+\.\s+/, '');
          olItems.push('<li>' + formatInlineMarkdownHtml(escapeHtml(olContent)) + '</li>');
          i++;
        }
        out.push('<ol>' + olItems.join('') + '</ol>');
        continue;
      }

      // Paragraph (gather until blank or block boundary)
      var paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,6}\s|```|>\s?|[-*+]\s|\d+\.\s|\|.+\|$|([-*_]){3,}$)/.test(lines[i].trim())
      ) {
        paraLines.push(formatInlineMarkdownHtml(escapeHtml(lines[i].trim())));
        i++;
      }
      if (paraLines.length > 0) {
        out.push('<p>' + paraLines.join('<br />') + '</p>');
      }
    }

    return out.join('\n');
  }

  return {
    normalizeUrlInput: normalizeUrlInput,
    deriveFilename: deriveFilename,
    buildDocumentMarkdown: buildDocumentMarkdown,
    convertHtmlToDocument: convertHtmlToDocument,
    convertJinaTextToDocument: convertJinaTextToDocument,
    renderMarkdownPreview: renderMarkdownPreview
  };
});
