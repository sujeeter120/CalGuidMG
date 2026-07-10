/* ═══════════════════════════════════════════
   MG1 Calibration Guide — Application
   ═══════════════════════════════════════════ */

(function () {
  'use strict';

  var CHAPTERS_DIR = 'chapters/';
  var TOC_FILE = CHAPTERS_DIR + 'toc.json';
  var SEARCH_INDEX_FILE = CHAPTERS_DIR + 'search_index.json';
  var TEST_CASES_FILE = 'test-cases.json';
  var DIAGRAMS_FILE = 'system-diagrams.json';
  var DTC_FILE = 'dtc-reference.json';
  var PARAMS_FILE = 'parameters.json';

  // ─── State ──────────────────────────────────────────────────
  var state = {
    chapters: [],
    contentCache: {},
    scrollCache: {},
    currentChapter: null,
    currentHeading: '',
    searchIndex: [],
    searchResults: [],
    searchResultIndex: -1,
    query: '',
    regexMode: false,
    caseSensitive: false,
    findMatches: [],
    findMatchIndex: -1,
    currentDiagram: null,
    testCases: [],
    testCaseFilter: 'all',
    diagrams: [],
    dtcs: [],
    dtcFilter: '',
    bookmarks: [],
    activeTab: 'chapters',
    history: [],
  };

  // ─── DOM refs ───────────────────────────────────────────────
  var dom = {};

  function cacheDom() {
    dom.searchInput = G('search-input');
    dom.searchCount = G('search-count');
    dom.searchRegexBtn = G('search-regex');
    dom.searchCaseBtn = G('search-case');
    dom.themeToggle = G('theme-toggle');
    dom.btnPrev = G('btn-prev');
    dom.btnNext = G('btn-next');
    dom.chapterIndicator = G('chapter-indicator');
    dom.sidebar = G('sidebar');
    dom.tocTree = G('toc-tree');
    dom.tocFilter = G('toc-filter');
    dom.searchResults = G('search-results');
    dom.chCount = G('ch-count');
    dom.contentArea = G('content-area');
    dom.content = G('content');
    dom.loading = G('loading');
    dom.statusText = G('status-text');
    dom.statusChapter = G('status-chapter');
    dom.findBar = G('find-bar');
    dom.findInput = G('find-input');
    dom.findCount = G('find-count');
    dom.findPrev = G('find-prev');
    dom.findNext = G('find-next');
    dom.findClose = G('find-close');
    dom.resizeHandle = G('resize-handle');
    dom.helpDialog = G('help-dialog');
    dom.helpToggle = G('help-toggle');
    dom.helpClose = G('help-close');
    dom.tcModal = G('tc-modal');
    dom.tcModalBody = G('tc-modal-body');
    dom.tcModalClose = G('tc-modal-close');
    dom.breadcrumbs = G('breadcrumbs');

    // Tab buttons & panels
    G('tab-chapters').addEventListener('click', function () { setActiveTab('chapters'); });
    G('tab-test-cases').addEventListener('click', function () { setActiveTab('test-cases'); });
    G('tab-diagrams').addEventListener('click', function () { setActiveTab('diagrams'); });
    G('tab-dtc').addEventListener('click', function () { setActiveTab('dtc'); });
    G('tab-params').addEventListener('click', function () { setActiveTab('params'); });
    G('tab-bookmarks').addEventListener('click', function () { setActiveTab('bookmarks'); });

    dom.panels = {
      chapters: G('panel-chapters'),
      'test-cases': G('panel-test-cases'),
      diagrams: G('panel-diagrams'),
      dtc: G('panel-dtc'),
      params: G('panel-params'),
      bookmarks: G('panel-bookmarks'),
    };

    // Test case
    dom.tcList = G('tc-list');
    dom.tcFilter = G('tc-filter');
    dom.tcDetail = G('tc-detail');

    // Diagrams
    dom.diagramList = G('diagram-list');
    dom.diagramView = G('diagram-view');
    dom.diagramModal = G('diagram-modal');
    dom.diagramModalTitle = G('diagram-modal-title');
    dom.diagramModalBody = G('diagram-modal-body');
    dom.diagramModalClose = G('diagram-modal-close');

    // DTC
    dom.dtcInput = G('dtc-input');
    dom.dtcList = G('dtc-list');
    dom.dtcDetail = G('dtc-detail');

    // Params
    dom.paramInput = G('param-input');
    dom.paramResults = G('param-results');

    // Bookmarks
    dom.bmList = G('bm-list');
    dom.bmClear = G('bm-clear');
  }

  function G(id) { return document.getElementById(id); }

  // ─── Utility ────────────────────────────────────────────────
  function escapeHtml(s) {
    var d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function makeSnippet(text, startIdx, maxLen) {
    var half = Math.floor(maxLen / 2);
    var begin = Math.max(0, startIdx - half);
    var end = Math.min(text.length, startIdx + half);
    if (begin > 0) {
      while (begin < startIdx && /\S/.test(text[begin])) begin--;
      if (begin > 0) begin = Math.max(0, begin - 1);
    }
    if (end < text.length) {
      while (end > startIdx && /\S/.test(text[end - 1])) end++;
      if (end < text.length) end = Math.min(text.length, end + 1);
    }
    var s = text.slice(begin, end);
    if (begin > 0) s = '\u2026' + s.trimStart();
    if (end < text.length) s = s.trimEnd() + '\u2026';
    return s;
  }

  function loadFile(url) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.onload = function () {
        // file:// protocol returns status 0 for success
        if (xhr.status === 0 || (xhr.status >= 200 && xhr.status < 400)) resolve(xhr.responseText);
        else reject(new Error('HTTP ' + xhr.status));
      };
      xhr.onerror = function () { reject(new Error('Network error')); };
      xhr.send();
    });
  }

  function getChapterTitle(num) {
    var i;
    for (i = 0; i < state.chapters.length; i++) {
      if (state.chapters[i].num === num) return state.chapters[i].title;
    }
    return '';
  }

  // ─── Theme ──────────────────────────────────────────────────
  var theme = {
    init: function () {
      var saved = localStorage.getItem('mg1-theme') || 'dark';
      document.documentElement.setAttribute('data-theme', saved);
      dom.themeToggle.textContent = saved === 'dark' ? '\u2601' : '\u2600';
    },
    toggle: function () {
      var cur = document.documentElement.getAttribute('data-theme');
      var next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('mg1-theme', next);
      dom.themeToggle.textContent = next === 'dark' ? '\u2601' : '\u2600';
      // Re-render mermaid with new theme
      if (typeof mermaid !== 'undefined') {
        try {
          mermaid.initialize({ startOnLoad: false, theme: next === 'dark' ? 'dark' : 'default', securityLevel: 'loose' });
          var charts = dom.contentArea.querySelectorAll('.mermaid-chart');
          if (charts.length > 0) renderMermaid();
        } catch (e) {}
      }
    },
  };

  // ─── Search Engine ──────────────────────────────────────────
  var searchEngine = {
    index: [],
    loaded: false,
    loadIndex: function () {
      if (searchEngine.loaded) return Promise.resolve();
      return loadFile(SEARCH_INDEX_FILE).then(function (text) {
        searchEngine.index = JSON.parse(text);
        searchEngine.loaded = true;
      }).catch(function () { searchEngine.index = []; searchEngine.loaded = true; });
    },
    query: function (q) {
      if (!q.trim()) { state.searchResults = []; state.searchResultIndex = -1; return []; }
      var flag = 'gu';
      if (!state.caseSensitive) flag = 'gui';
      var pattern;
      try {
        pattern = state.regexMode ? new RegExp(q, flag) : new RegExp(escapeRegex(q), flag);
      } catch (e) { state.searchResults = []; state.searchResultIndex = -1; return []; }
      var results = [], idx, entry, match, indices, text;
      for (idx = 0; idx < searchEngine.index.length; idx++) {
        entry = searchEngine.index[idx];
        indices = [];
        text = entry.text;
        while ((match = pattern.exec(text)) !== null) {
          indices.push(match.index);
          if (indices.length >= 20) break;
        }
        if (indices.length > 0) {
          results.push({ ch: entry.ch, title: entry.title, snippet: makeSnippet(text, indices[0], 120), matchCount: indices.length });
        }
      }
      results.sort(function (a, b) { return b.matchCount - a.matchCount; });
      state.searchResults = results;
      state.searchResultIndex = results.length > 0 ? 0 : -1;
      return results;
    },
  };

  // ─── Chapter Loader ─────────────────────────────────────────
  var MAX_CACHE = 5;
  var loader = {
    loadChapter: function (chNum) {
      if (state.contentCache[chNum]) return Promise.resolve(state.contentCache[chNum]);
      var fn = 'ch' + String(chNum).padStart(2, '0') + '.html';
      return loadFile(CHAPTERS_DIR + fn).then(function (text) {
        // Evict oldest cached chapters if over limit
        var keys = Object.keys(state.contentCache);
        if (keys.length >= MAX_CACHE) {
          // Remove the chapter that is NOT current, prev, or next
          var keep = new Set();
          keep.add(state.currentChapter);
          var idx = nav.getChIndex(state.currentChapter);
          if (idx > 0) keep.add(state.chapters[idx - 1].num);
          if (idx < state.chapters.length - 1) keep.add(state.chapters[idx + 1].num);
          for (var i = 0; i < keys.length; i++) {
            if (!keep.has(+keys[i])) { delete state.contentCache[keys[i]]; break; }
          }
        }
        state.contentCache[chNum] = text;
        return text;
      }).catch(function () {
        return '<div class="error"><p>Failed to load chapter ' + chNum + '.</p></div>';
      });
    },
    showChapter: function (chNum, highlightTerms) {
      if (chNum === state.currentChapter && !highlightTerms) return Promise.resolve();
      if (state.currentChapter !== null) state.scrollCache[state.currentChapter] = dom.content.scrollTop;
      var self = this;
      return this.loadChapter(chNum).then(function (html) {
        dom.contentArea.innerHTML = html;
        state.currentChapter = chNum;
        state.currentHeading = '';
        // highlight active TOC
        var items = $$('.toc-item'), i;
        for (i = 0; i < items.length; i++) items[i].classList.toggle('active', +items[i].dataset.ch === chNum);
        var entry = null;
        for (i = 0; i < state.chapters.length; i++) { if (state.chapters[i].num === chNum) { entry = state.chapters[i]; break; } }
        dom.chapterIndicator.textContent = entry ? 'Ch ' + entry.num : '\u2014';
        // Sync mobile bottom nav indicators
        var mobIndicators = $$('#mobile-bottom-nav .chapter-indicator');
        for (var mi = 0; mi < mobIndicators.length; mi++) {
          mobIndicators[mi].textContent = entry ? 'Ch ' + entry.num : '\u2014';
        }
        dom.statusChapter.textContent = entry ? 'Ch ' + entry.num + ': ' + entry.title : '';
        document.title = entry ? 'Ch ' + entry.num + ': ' + entry.title + ' — MG1 Calibration Guide' : 'Bosch MG1 Calibration Guide';
        // breadcrumbs
        updateBreadcrumbs('chapter', chNum, entry ? entry.title : '');
        // Parameter auto-linking
        linkParamsInContent(dom.contentArea);
        // Cross-references
        appendChapterXrefs(chNum, dom.contentArea);
        // Chapter-internal table of contents
        buildChapterTOC();
        // Mermaid render
        renderMermaid();
        // Scroll
        if (highlightTerms && highlightTerms.trim()) {
          dom.content.scrollTop = 0;
          highlightInNode(dom.contentArea, highlightTerms);
        } else if (state.scrollCache[chNum] !== undefined) {
          dom.content.scrollTop = state.scrollCache[chNum];
        } else {
          dom.content.scrollTop = 0;
        }
        // Update heading on scroll
        updateScrollHeading();
        addCopyButtons();
        hideFind();
        // Preload adjacent chapters in background (non-blocking)
        var cIdx = nav.getChIndex(chNum);
        if (cIdx > 0) loader.loadChapter(state.chapters[cIdx - 1].num);
        if (cIdx < state.chapters.length - 1) loader.loadChapter(state.chapters[cIdx + 1].num);
      });
    },
  };

  // ─── Breadcrumbs ────────────────────────────────────────────
  function updateBreadcrumbs(type, id, label) {
    dom.breadcrumbs.innerHTML = '';
    var parts = [];
    if (type === 'chapter') parts.push({ label: 'Chapter ' + id, icon: '\uD83D\uDCC4', active: true });
    else if (type === 'testcase') parts.push({ label: 'Test Case: ' + label.slice(0, 40), icon: '\u2699', active: true });
    else if (type === 'diagram') parts.push({ label: 'Diagram: ' + label.slice(0, 40), icon: '\uD83D\uDD0D', active: true });
    else if (type === 'dtc') parts.push({ label: 'DTC: ' + id, icon: '\u26A0', active: true });
    else return;
    var i;
    for (i = 0; i < parts.length; i++) {
      if (i > 0) { var sep = document.createElement('span'); sep.className = 'bc-sep'; sep.textContent = '\u203A'; dom.breadcrumbs.appendChild(sep); }
      var el = document.createElement('span');
      el.className = 'bc-item' + (parts[i].active ? ' bc-active' : '');
      el.textContent = parts[i].icon + ' ' + parts[i].label;
      dom.breadcrumbs.appendChild(el);
    }
    dom.breadcrumbs.classList.remove('hidden');
  }

  function clearBreadcrumbs() {
    dom.breadcrumbs.classList.add('hidden');
    dom.breadcrumbs.innerHTML = '';
  }

  function updateScrollHeading() {
    // Track which heading is visible
    var headings = dom.contentArea.querySelectorAll('h2, h3');
    var i;
    for (i = 0; i < headings.length; i++) {
      headings[i].dataset._hIdx = i;
    }
  }

  // ─── Code Copy ──────────────────────────────────────────────
  function addCopyButtons() {
    var blocks = $$('.code-block'), i;
    for (i = 0; i < blocks.length; i++) {
      if (blocks[i].querySelector('.copy-btn')) continue;
      var btn = document.createElement('button');
      btn.className = 'copy-btn';
      btn.title = 'Copy to clipboard';
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14"><rect x="9" y="9" width="13" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
      btn.addEventListener('click', makeCopyHandler(blocks[i]));
      blocks[i].style.position = 'relative';
      blocks[i].appendChild(btn);
    }
  }

  function fallbackCopy(text, btn) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
    document.body.appendChild(ta);
    try { ta.select(); document.execCommand('copy'); btn.innerHTML = '<span style="font-size:11px;">Copied!</span>'; setTimeout(function () { btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14"><rect x="9" y="9" width="13" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" fill="none" stroke="currentColor" stroke-width="2"/></svg>'; }, 1500); } catch (e) { btn.innerHTML = '<span style="font-size:11px;">Failed</span>'; setTimeout(function () { btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14"><rect x="9" y="9" width="13" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" fill="none" stroke="currentColor" stroke-width="2"/></svg>'; }, 1500); }
    try { document.body.removeChild(ta); } catch (e) {}
  }

  // ─── Chapter Internal TOC ────────────────────────────────────
  function buildChapterTOC() {
    var container = dom.contentArea;
    if (!container) return;
    // Remove existing chapter TOC if present
    var existing = container.querySelector('.chapter-toc');
    if (existing) existing.remove();
    var headings = container.querySelectorAll('h1, h2, h3');
    if (headings.length < 3) return; // only show if 3+ sections
    var items = [], i, h, level, num, text, tag;
    for (i = 0; i < headings.length; i++) {
      h = headings[i];
      if (!h.id) h.id = 'sec-' + i;
      tag = h.tagName.toLowerCase();
      if (tag === 'h1') continue; // skip the chapter title itself
      level = tag === 'h2' ? 2 : 3;
      text = h.textContent.replace(/^\d+(\.\d+)*\s*/, '').trim();
      if (!text) continue;
      items.push({ level: level, id: h.id, text: text });
    }
    if (items.length < 2) return;
    var tocDiv = document.createElement('div');
    tocDiv.className = 'chapter-toc';
    var title = document.createElement('div');
    title.className = 'chapter-toc-title';
    title.textContent = 'In This Chapter';
    tocDiv.appendChild(title);
    var list = document.createElement('ul');
    list.className = 'chapter-toc-list';
    for (i = 0; i < items.length; i++) {
      var li = document.createElement('li');
      li.className = 'chapter-toc-item';
      var a = document.createElement('a');
      a.className = 'chapter-toc-link ' + (items[i].level === 2 ? 'h2' : 'h3');
      a.textContent = items[i].text;
      a.href = '#' + items[i].id;
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var targetId = this.getAttribute('href').slice(1);
        var target = document.getElementById(targetId);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
      li.appendChild(a);
      list.appendChild(li);
    }
    tocDiv.appendChild(list);
    // Insert after h1
    var h1 = container.querySelector('h1');
    if (h1 && h1.nextSibling) {
      h1.parentNode.insertBefore(tocDiv, h1.nextSibling);
    } else {
      container.insertBefore(tocDiv, container.firstChild);
    }
  }

  // ─── Mermaid Render ──────────────────────────────────────────
  function renderMermaid() {
    // Render any mermaid-chart divs in the chapter content
    var charts = dom.contentArea.querySelectorAll('.mermaid-chart');
    if (charts.length === 0) return;
    if (typeof mermaid === 'undefined') return;
    try {
      mermaid.initialize({ startOnLoad: false, theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'default', securityLevel: 'loose' });
      mermaid.run({ nodes: charts });
    } catch (e) {
      console.warn('Mermaid render failed:', e);
    }
  }

  function makeCopyHandler(block) {
    return function () {
      var code = block.querySelector('code');
      if (!code) return;
      var text = code.textContent;
      var btn = block.querySelector('.copy-btn');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          btn.innerHTML = '<span style="font-size:11px;">Copied!</span>';
          setTimeout(function () { btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14"><rect x="9" y="9" width="13" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" fill="none" stroke="currentColor" stroke-width="2"/></svg>'; }, 1500);
        }).catch(function () {
          fallbackCopy(text, btn);
        });
      } else {
        fallbackCopy(text, btn);
      }
    };
  }

  // ─── Navigation ─────────────────────────────────────────────
  var nav = {
    getChIndex: function (chNum) {
      var i;
      for (i = 0; i < state.chapters.length; i++) { if (state.chapters[i].num === chNum) return i; }
      return -1;
    },
    goTo: function (chNum) {
      if (chNum < 1) return Promise.resolve();
      setActiveTab('chapters');
      var q = state.query.trim();
      // Close sidebar on mobile when navigating
      if (window.innerWidth <= 768) closeSidebar();
      return loader.showChapter(chNum, q);
    },
    prev: function () {
      if (state.currentChapter === null) return;
      var idx = nav.getChIndex(state.currentChapter);
      if (idx > 0) nav.goTo(state.chapters[idx - 1].num);
    },
    next: function () {
      if (state.currentChapter === null) return;
      var idx = nav.getChIndex(state.currentChapter);
      if (idx < state.chapters.length - 1) nav.goTo(state.chapters[idx + 1].num);
    },
  };

  // ─── Sidebar Tabs ───────────────────────────────────────────
  function setActiveTab(tab) {
    state.activeTab = tab;
    var tabs = ['chapters', 'test-cases', 'diagrams', 'dtc', 'params', 'bookmarks'];
    var i, t, btn, panel;
    for (i = 0; i < tabs.length; i++) {
      t = tabs[i];
      btn = G('tab-' + t);
      panel = G('panel-' + t);
      if (btn) btn.className = 'sidebar-tab' + (t === tab ? ' active' : '');
      if (panel) panel.className = 'sidebar-panel' + (t === tab ? '' : ' hidden');
    }
    dom.searchResults.classList.add('hidden');
    dom.tocTree.classList.remove('hidden');
    // Lazy load data on first tab click
    if (tab === 'test-cases' && testCases.all.length === 0) {
      dom.tcList.innerHTML = '<div class="search-result-empty">Loading...</div>';
      testCases.load().then(function () { testCases.renderList(); });
    } else if (tab === 'test-cases') {
      testCases.renderList();
    } else if (tab === 'diagrams' && diagrams.all.length === 0) {
      diagrams.load();
    } else if (tab === 'dtc' && dtcBrowser.all.length === 0) {
      dtcBrowser.load();
    } else if (tab === 'params' && paramSearch.all.length === 0) {
      paramSearch.load();
    }
  }

  var PART_NAMES = [
    { roman: 'I', name: 'MG1 Platform & Calibration Fundamentals' },
    { roman: 'II', name: 'Air Path Architecture & Calibration' },
    { roman: 'III', name: 'Fuel System & Injection Calibration' },
    { roman: 'IV', name: 'Combustion & Cold Start Calibration' },
    { roman: 'V', name: 'Thermal Management & Component Protection' },
    { roman: 'VI', name: 'Aftertreatment System Calibration' },
    { roman: 'VII', name: 'Vehicle-Level Functions & Emissions' },
    { roman: 'VIII', name: 'On-Board Diagnostics & Fault Management' },
    { roman: 'IX', name: 'Reference, Special Topics & Case Studies' },
    { roman: 'X', name: 'Interview Preparation for Calibration Engineers' },
    { roman: 'XI', name: 'Control Systems for Calibration Engineers' },
    { roman: 'XII', name: 'Mathematics for Calibration Engineers' },
    { roman: 'XIII', name: 'AI & Machine Learning for Calibration Engineers' },
  ];

  // ─── TOC ────────────────────────────────────────────────────
  function buildTOC() {
    dom.tocTree.innerHTML = '';
    var i, ch, el, currentPart = -1, partInfo, partEl;
    for (i = 0; i < state.chapters.length; i++) {
      ch = state.chapters[i];
      if (ch.part && ch.part !== currentPart) {
        currentPart = ch.part;
        partInfo = PART_NAMES[currentPart - 1];
        if (partInfo) {
          partEl = document.createElement('div');
          partEl.className = 'toc-part';
          partEl.dataset.part = currentPart;
          var toggle = localStorage.getItem('mg1-toc-part-' + currentPart) !== 'collapsed' ? '&#9660;' : '&#9654;';
          partEl.innerHTML = '<div class="toc-part-header"><span class="toc-part-roman">Part ' + partInfo.roman + '</span><span class="toc-part-title">' + partInfo.name + '</span><span class="toc-part-toggle">' + toggle + '</span></div>';
          partEl.addEventListener('click', function (e) {
            var p = +this.dataset.part;
            var collapsed = localStorage.getItem('mg1-toc-part-' + p) === 'collapsed';
            var items = this.parentElement.querySelectorAll('.toc-item');
            var i;
            for (i = 0; i < items.length; i++) {
              if (items[i].dataset.part === String(p)) items[i].style.display = collapsed ? '' : 'none';
            }
            var tog = this.querySelector('.toc-part-toggle');
            tog.innerHTML = collapsed ? '&#9660;' : '&#9654;';
            localStorage.setItem('mg1-toc-part-' + p, collapsed ? 'expanded' : 'collapsed');
          });
          dom.tocTree.appendChild(partEl);
        }
      }
      el = document.createElement('div');
      el.className = 'toc-item';
      el.dataset.ch = ch.num;
      el.dataset.part = ch.part || '';
      el.innerHTML = '<span class="toc-num">' + ch.num + '.</span><span class="toc-title">' + escapeHtml(ch.title) + '</span>';
      el.addEventListener('click', makeTOCClick(ch.num));
      dom.tocTree.appendChild(el);
      // Apply saved collapsed state
      if (ch.part && localStorage.getItem('mg1-toc-part-' + ch.part) === 'collapsed') el.style.display = 'none';
    }
    G('ch-count').textContent = state.chapters.length;
    if (state.chapters.length > 0) loader.showChapter(state.chapters[0].num);
  }

  function makeTOCClick(num) {
    return function () { nav.goTo(num); };
  }

  // ─── TOC Filter ─────────────────────────────────────────────
  function filterTOC(q) {
    var items = dom.tocTree.querySelectorAll('.toc-item');
    var parts = dom.tocTree.querySelectorAll('.toc-part');
    var upper = q.toUpperCase();
    var i, item, title, match;
    for (i = 0; i < items.length; i++) {
      item = items[i];
      title = item.textContent || '';
      match = !q || title.toUpperCase().indexOf(upper) !== -1;
      item.classList.toggle('hidden-by-filter', !match && !!q);
    }
    if (q) {
      for (i = 0; i < parts.length; i++) {
        var visible = false;
        var siblings = parts[i].parentElement.querySelectorAll('.toc-item[data-part="' + parts[i].dataset.part + '"]');
        var j;
        for (j = 0; j < siblings.length; j++) {
          if (!siblings[j].classList.contains('hidden-by-filter')) { visible = true; break; }
        }
        parts[i].style.display = visible ? '' : 'none';
      }
    } else {
      for (i = 0; i < parts.length; i++) parts[i].style.display = '';
    }
  }

  // ─── Search UI ──────────────────────────────────────────────
  function refreshSearchResultsList() {
    dom.searchResults.innerHTML = '';
    if (state.searchResults.length === 0) {
      dom.searchResults.innerHTML = '<div class="search-result-empty">No results found</div>';
      dom.searchCount.textContent = '0';
      return;
    }
    dom.searchCount.textContent = String(state.searchResults.length);
    var i, r, el;
    for (i = 0; i < state.searchResults.length; i++) {
      r = state.searchResults[i];
      el = document.createElement('div');
      el.className = 'search-result-item' + (i === state.searchResultIndex ? ' active' : '');
      el.innerHTML = '<div class="result-chapter">Ch ' + r.ch + ': ' + escapeHtml(r.title) + ' (' + r.matchCount + ' matches)</div><div class="result-snippet">' + escapeHtml(r.snippet) + '</div>';
      el.addEventListener('click', makeSearchClick(r.ch));
      dom.searchResults.appendChild(el);
    }
  }

  function makeSearchClick(ch) {
    return function () { nav.goTo(ch); hideSearchResults(); };
  }

  function showSearchResults() {
    setActiveTab('chapters');
    dom.tocTree.classList.add('hidden');
    dom.searchResults.classList.remove('hidden');
  }
  function hideSearchResults() {
    dom.tocTree.classList.remove('hidden');
    dom.searchResults.classList.add('hidden');
  }

  // ─── Parameter Auto-Linking in Chapter Content ──────────────
  function linkParamsInContent(root) {
    if (!paramSearch.knownParams || paramSearch.knownParams.length === 0) return;
    var params = paramSearch.knownParams.slice().sort(function (a, b) { return b.length - a.length; });
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [], node;
    while ((node = walker.nextNode())) nodes.push(node);
    var i, j, text, parent, frag, parts, re, match, span;
    for (i = 0; i < nodes.length; i++) {
      node = nodes[i];
      parent = node.parentNode;
      if (parent.nodeType === 1 && (parent.tagName === 'A' || parent.tagName === 'SPAN' || parent.tagName === 'CODE' || parent.tagName === 'PRE')) continue;
      text = node.nodeValue;
      re = /\b([A-Z][A-Z0-9_]{2,})\b/g;
      parts = []; var lastIdx = 0;
      while ((match = re.exec(text)) !== null) {
        if (params.indexOf(match[1]) !== -1) {
          if (match.index > lastIdx) parts.push(document.createTextNode(text.slice(lastIdx, match.index)));
          span = document.createElement('span');
          span.className = 'chapter-param-chip';
          span.textContent = match[1];
          span.dataset.param = match[1];
          span.addEventListener('click', function (e) {
            e.stopPropagation();
            dom.searchInput.value = this.dataset.param; state.query = this.dataset.param;
            dom.searchInput.focus(); dom.searchInput.dispatchEvent(new Event('input'));
          });
          parts.push(span);
          lastIdx = match.index + match[0].length;
        }
      }
      if (parts.length > 0) {
        if (lastIdx < text.length) parts.push(document.createTextNode(text.slice(lastIdx)));
        frag = document.createRange().createContextualFragment('');
        for (j = 0; j < parts.length; j++) frag.appendChild(parts[j]);
        parent.replaceChild(frag, node);
      }
    }
  }

  // ─── Chapter Cross-References ────────────────────────────────
  function buildChapterXrefs() {
    // Reverse maps: chapter → testCases, DTCs, diagrams
    var chXrefs = { testCases: {}, dtcs: {}, diagrams: {} };
    var i, j, tc, dtc, diag, ch;
    for (i = 0; i < testCases.all.length; i++) {
      tc = testCases.all[i];
      if (tc.relatedChapters) {
        for (j = 0; j < tc.relatedChapters.length; j++) {
          ch = tc.relatedChapters[j];
          if (!chXrefs.testCases[ch]) chXrefs.testCases[ch] = [];
          chXrefs.testCases[ch].push(tc);
        }
      }
    }
    for (i = 0; i < dtcBrowser.all.length; i++) {
      dtc = dtcBrowser.all[i];
      if (dtc.chapter) {
        ch = dtc.chapter;
        if (!chXrefs.dtcs[ch]) chXrefs.dtcs[ch] = [];
        chXrefs.dtcs[ch].push(dtc);
      }
    }
    for (i = 0; i < diagrams.all.length; i++) {
      diag = diagrams.all[i];
      if (diag.nodes) {
        for (j = 0; j < diag.nodes.length; j++) {
          if (diag.nodes[j].chapter) {
            ch = diag.nodes[j].chapter;
            if (!chXrefs.diagrams[ch]) chXrefs.diagrams[ch] = [];
            if (chXrefs.diagrams[ch].indexOf(diag) === -1) chXrefs.diagrams[ch].push(diag);
          }
        }
      }
    }
    return chXrefs;
  }

  var chapterXrefs = null;

  function appendChapterXrefs(chNum, container) {
    if (!chapterXrefs) chapterXrefs = buildChapterXrefs();
    var tcs = chapterXrefs.testCases[chNum] || [];
    var dtcList = chapterXrefs.dtcs[chNum] || [];
    var diagList = chapterXrefs.diagrams[chNum] || [];
    if (tcs.length === 0 && dtcList.length === 0 && diagList.length === 0) return;

    var html = '<div class="chapter-xrefs"><h3>Related References</h3>';

    if (tcs.length > 0) {
      html += '<div class="xref-group"><span class="xref-group-label">Test Cases</span><div class="xref-items">';
      for (var i = 0; i < tcs.length; i++) {
        html += '<a class="xref-item xref-tc" data-tc="' + escapeHtml(tcs[i].id) + '">' + escapeHtml(tcs[i].id) + ': ' + escapeHtml(tcs[i].title) + '</a>';
      }
      html += '</div></div>';
    }

    if (dtcList.length > 0) {
      html += '<div class="xref-group"><span class="xref-group-label">DTC Codes</span><div class="xref-items">';
      for (var i = 0; i < dtcList.length; i++) {
        html += '<a class="xref-item xref-dtc" data-dtc="' + escapeHtml(dtcList[i].code) + '">' + escapeHtml(dtcList[i].code) + ': ' + escapeHtml(dtcList[i].description) + '</a>';
      }
      html += '</div></div>';
    }

    if (diagList.length > 0) {
      html += '<div class="xref-group"><span class="xref-group-label">System Diagrams</span><div class="xref-items">';
      for (var i = 0; i < diagList.length; i++) {
        html += '<a class="xref-item xref-diagram" data-diagram="' + escapeHtml(diagList[i].id) + '">' + escapeHtml(diagList[i].title) + '</a>';
      }
      html += '</div></div>';
    }

    html += '</div>';

    var div = document.createElement('div');
    div.innerHTML = html;
    container.appendChild(div.firstElementChild);

    // Wire click handlers
    container.querySelectorAll('.xref-tc').forEach(function (el) {
      el.addEventListener('click', function () { setActiveTab('test-cases'); testCases.showDetail(this.dataset.tc); });
    });
    container.querySelectorAll('.xref-dtc').forEach(function (el) {
      el.addEventListener('click', function () { setActiveTab('dtc'); dtcBrowser.showDetail(this.dataset.dtc); });
    });
    container.querySelectorAll('.xref-diagram').forEach(function (el) {
      el.addEventListener('click', function () { diagrams.render(this.dataset.diagram); setActiveTab('diagrams'); });
    });
  }

  // ─── Text Highlighting ──────────────────────────────────────
  function highlightInNode(root, query) {
    if (!query.trim()) return;
    var flag = 'gu';
    if (!state.caseSensitive) flag = 'gui';
    var pattern;
    try {
      pattern = state.regexMode ? new RegExp(query, flag) : new RegExp(escapeRegex(query), flag);
    } catch (e) { return; }
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        return n.parentElement && (n.parentElement.closest('.code-block') || n.parentElement.closest('.table-wrap')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    var i, node, text, frag, lastIdx, m, mark;
    for (i = 0; i < nodes.length; i++) {
      node = nodes[i]; text = node.textContent; frag = document.createDocumentFragment(); lastIdx = 0; pattern.lastIndex = 0;
      while ((m = pattern.exec(text)) !== null) {
        if (m.index > lastIdx) frag.appendChild(document.createTextNode(text.slice(lastIdx, m.index)));
        mark = document.createElement('mark'); mark.className = 'search-highlight'; mark.textContent = m[0]; frag.appendChild(mark);
        lastIdx = pattern.lastIndex;
      }
      if (lastIdx < text.length) frag.appendChild(document.createTextNode(text.slice(lastIdx)));
      node.parentNode.replaceChild(frag, node);
    }
    var first = root.querySelector('.search-highlight');
    if (first) { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); first.classList.add('active'); }
  }

  // ─── Find in Page ───────────────────────────────────────────
  function showFind() { dom.findBar.classList.remove('hidden'); dom.findInput.value = ''; dom.findInput.focus(); dom.findCount.textContent = '0/0'; state.findMatches = []; state.findMatchIndex = -1; }
  function hideFind() { dom.findBar.classList.add('hidden'); clearFindHighlights(); }

  function clearFindHighlights() {
    var marks = dom.contentArea.querySelectorAll('.search-highlight'), i, m, p;
    for (i = 0; i < marks.length; i++) { m = marks[i]; p = m.parentNode; p.replaceChild(document.createTextNode(m.textContent), m); p.normalize(); }
  }

  function doFind(query) {
    clearFindHighlights(); state.findMatches = []; state.findMatchIndex = -1;
    if (!query.trim()) { dom.findCount.textContent = '0/0'; return; }
    var pattern;
    try { pattern = new RegExp(escapeRegex(query), 'gi'); } catch (e) { dom.findCount.textContent = '0/0'; return; }
    var walker = document.createTreeWalker(dom.contentArea, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { return n.parentElement && (n.parentElement.closest('.code-block') || n.parentElement.closest('.table-wrap') || n.parentElement.closest('.search-highlight')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }
    });
    var nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    var marks = [], i, node, text, frag, lastIdx, m, mark;
    for (i = 0; i < nodes.length; i++) {
      node = nodes[i]; text = node.textContent; frag = document.createDocumentFragment(); lastIdx = 0; pattern.lastIndex = 0;
      while ((m = pattern.exec(text)) !== null) {
        if (m.index > lastIdx) frag.appendChild(document.createTextNode(text.slice(lastIdx, m.index)));
        mark = document.createElement('mark'); mark.className = 'search-highlight'; mark.textContent = m[0]; frag.appendChild(mark); marks.push(mark);
        lastIdx = pattern.lastIndex;
      }
      if (lastIdx < text.length) frag.appendChild(document.createTextNode(text.slice(lastIdx)));
      node.parentNode.replaceChild(frag, node);
    }
    state.findMatches = marks; state.findMatchIndex = marks.length > 0 ? 0 : -1;
    dom.findCount.textContent = marks.length > 0 ? '1/' + marks.length : '0/0';
    if (marks.length > 0) { marks[0].scrollIntoView({ block: 'center', behavior: 'smooth' }); marks[0].classList.add('active'); }
  }

  function findPrev() {
    if (state.findMatches.length === 0) return;
    var i; for (i = 0; i < state.findMatches.length; i++) state.findMatches[i].classList.remove('active');
    state.findMatchIndex = (state.findMatchIndex - 1 + state.findMatches.length) % state.findMatches.length;
    state.findMatches[state.findMatchIndex].classList.add('active');
    state.findMatches[state.findMatchIndex].scrollIntoView({ block: 'center', behavior: 'smooth' });
    dom.findCount.textContent = (state.findMatchIndex + 1) + '/' + state.findMatches.length;
  }

  function findNext() {
    if (state.findMatches.length === 0) return;
    var i; for (i = 0; i < state.findMatches.length; i++) state.findMatches[i].classList.remove('active');
    state.findMatchIndex = (state.findMatchIndex + 1) % state.findMatches.length;
    state.findMatches[state.findMatchIndex].classList.add('active');
    state.findMatches[state.findMatchIndex].scrollIntoView({ block: 'center', behavior: 'smooth' });
    dom.findCount.textContent = (state.findMatchIndex + 1) + '/' + state.findMatches.length;
  }

  // ─── Test Cases ─────────────────────────────────────────────
  var testCases = {
    all: [],
    load: function () {
      return loadFile(TEST_CASES_FILE).then(function (text) {
        testCases.all = JSON.parse(text);
        testCases.renderList();
        dom.tcDetail.innerHTML = '<div class="tc-welcome"><p>Select a test case to view the diagnostic workflow.</p></div>';
      }).catch(function () { dom.tcList.innerHTML = '<div class="search-result-empty">Failed to load test cases.</div>'; });
    },
    renderList: function () {
      dom.tcList.innerHTML = '';
      var filtered = testCases.all, filter = state.testCaseFilter;
      if (filter !== 'all') {
        filtered = []; var i;
        for (i = 0; i < testCases.all.length; i++) { if (testCases.all[i].difficulty === filter) filtered.push(testCases.all[i]); }
      }
      if (filtered.length === 0) { dom.tcList.innerHTML = '<div class="search-result-empty">No test cases match filter.</div>'; return; }
      var i, tc, el;
      for (i = 0; i < filtered.length; i++) {
        tc = filtered[i];
        el = document.createElement('div'); el.className = 'tc-list-item';
        el.innerHTML = '<span class="tc-diff tc-diff-' + tc.difficulty + '">' + tc.difficulty + '</span><span class="tc-title">' + escapeHtml(tc.title) + '</span>';
        el.addEventListener('click', makeTCClick(tc.id));
        dom.tcList.appendChild(el);
      }
    },
    showDetail: function (id) {
      var tc = null, i;
      for (i = 0; i < testCases.all.length; i++) { if (testCases.all[i].id === id) { tc = testCases.all[i]; break; } }
      if (!tc) return;
      var items = dom.tcList.querySelectorAll('.tc-list-item');
      for (i = 0; i < items.length; i++) items[i].classList.remove('active');
      var activeIdx = -1;
      for (i = 0; i < testCases.all.length; i++) { if (testCases.all[i].id === id) { activeIdx = i; break; } }
      if (activeIdx >= 0 && items[activeIdx]) items[activeIdx].classList.add('active');

      updateBreadcrumbs('testcase', id, tc.title);

      var html = '<div class="tc-detail tc-detail-modal">';
      html += '<div class="tc-header"><span class="tc-diff tc-diff-' + tc.difficulty + '">' + tc.difficulty + '</span><h2>' + escapeHtml(tc.title) + '</h2><div class="tc-tags">';
      for (i = 0; i < tc.tags.length; i++) html += '<span class="tc-tag">' + escapeHtml(tc.tags[i]) + '</span>';
      html += '</div></div>';
      html += makeTCSection('\u25BC', 'Scenario', '<p>' + escapeHtml(tc.scenario) + '</p>', true);
      html += makeTCSection('\u25BC', 'Symptoms', '<ul>' + tc.symptoms.map(function (s) { return '<li>' + escapeHtml(s) + '</li>'; }).join('') + '</ul>', true);
      html += makeTCSection('\u25BC', 'Root Cause Analysis', '<p>' + escapeHtml(tc.rootCause) + '</p>', true);
      html += makeTCSection('\u25B6', 'Diagnosis Steps', '<ol>' + tc.diagnosis.map(function (s) { return '<li>' + escapeHtml(s) + '</li>'; }).join('') + '</ol>', false);
      html += makeTCSection('\u25B6', 'Solution', '<p>' + escapeHtml(tc.solution) + '</p>', false);
      html += makeTCSection('\u25B6', 'Verification', '<ul>' + tc.verification.map(function (s) { return '<li>' + escapeHtml(s) + '</li>'; }).join('') + '</ul>', false);
      if (tc.prevention) html += makeTCSection('\u25B6', 'Prevention', '<p>' + escapeHtml(tc.prevention) + '</p>', false);
      if (tc.parameters && tc.parameters.length > 0) {
        html += makeTCSection('\u25B6', 'Key Parameters', '<div class="tc-params">' + tc.parameters.map(function (p) { return '<span class="tc-param-chip" data-param="' + escapeHtml(p) + '">' + escapeHtml(p) + '</span>'; }).join('') + '</div>', false);
      }
      if (tc.relatedChapters && tc.relatedChapters.length > 0) {
        html += makeTCSection('\u25B6', 'Related Chapters', '<div class="tc-ch-links">' + tc.relatedChapters.map(function (ch) { var t = getChapterTitle(ch); return t ? '<a href="#" class="tc-ch-link" data-ch="' + ch + '">Ch ' + ch + ': ' + escapeHtml(t) + '</a>' : ''; }).join('') + '</div>', false);
      }
      html += '</div>';
      dom.tcModalBody.innerHTML = html;

      // Wire param chips
      var chips = dom.tcModalBody.querySelectorAll('.tc-param-chip');
      for (i = 0; i < chips.length; i++) {
        chips[i].addEventListener('click', function () { dom.searchInput.value = this.dataset.param; state.query = this.dataset.param; dom.searchInput.focus(); dom.searchInput.dispatchEvent(new Event('input')); });
      }
      var chLinks = dom.tcModalBody.querySelectorAll('.tc-ch-link');
      for (i = 0; i < chLinks.length; i++) {
        chLinks[i].addEventListener('click', function (e) { e.preventDefault(); nav.goTo(+this.dataset.ch); });
      }

      dom.tcModal.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    },
  };

  function makeTCClick(id) { return function () { testCases.showDetail(id); }; }

  function makeTCSection(icon, label, body, expanded) {
    return '<div class="tc-section' + (expanded ? ' expanded' : '') + '"><div class="tc-section-header" onclick="this.parentElement.classList.toggle(\'expanded\')"><span class="tc-section-icon">' + icon + '</span><span class="tc-section-label">' + label + '</span></div><div class="tc-section-body">' + body + '</div></div>';
  }

  // ─── System Diagrams ────────────────────────────────────────
  var diagrams = {
    all: [],
    load: function () {
      return loadFile(DIAGRAMS_FILE).then(function (text) {
        diagrams.all = JSON.parse(text);
        diagrams.renderList();
      }).catch(function () {});
    },
    renderList: function () {
      dom.diagramList.innerHTML = '';
      var i, d, el;
      for (i = 0; i < diagrams.all.length; i++) {
        d = diagrams.all[i];
        el = document.createElement('div'); el.className = 'tc-list-item';
        el.innerHTML = '<span class="diagram-icon">\uD83D\uDD0D</span><span class="tc-title">' + escapeHtml(d.title) + '</span>';
        el.addEventListener('click', makeDiagramClick(d.id));
        dom.diagramList.appendChild(el);
      }
    },
    render: function (id) {
      var d = null, i;
      for (i = 0; i < diagrams.all.length; i++) { if (diagrams.all[i].id === id) { d = diagrams.all[i]; break; } }
      if (!d) { dom.diagramView.innerHTML = '<div class="search-result-empty">Diagram not found.</div>'; return; }
      state.currentDiagram = id;

      updateBreadcrumbs('diagram', id, d.title);

      var items = dom.diagramList.querySelectorAll('.tc-list-item');
      for (i = 0; i < items.length; i++) items[i].classList.remove('active');
      var found = -1;
      for (i = 0; i < diagrams.all.length; i++) { if (diagrams.all[i].id === id) { found = i; break; } }
      if (found >= 0 && items[found]) items[found].classList.add('active');

      dom.diagramView.innerHTML = diagrams.buildDiagramHTML(d);
      var container = dom.diagramView.querySelector('.diagram-container');
      container.appendChild(diagrams.buildSVGArrows(d, container));
      // Expand button
      var expandBtn = document.createElement('button');
      expandBtn.className = 'diagram-expand-btn';
      expandBtn.textContent = 'View Full Diagram \u2191';
      expandBtn.addEventListener('click', function () { diagrams.renderInModal(id); });
      container.appendChild(expandBtn);
      diagrams.wireClicks(container);
    },
    renderInModal: function (id) {
      var d = null, i;
      for (i = 0; i < diagrams.all.length; i++) { if (diagrams.all[i].id === id) { d = diagrams.all[i]; break; } }
      if (!d) return;
      dom.diagramModalTitle.textContent = d.title;
      dom.diagramModalBody.innerHTML = diagrams.buildDiagramHTML(d, true);
      dom.diagramModal.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
      var self = this;
      requestAnimationFrame(function () {
        var container = dom.diagramModalBody.querySelector('.diagram-container');
        container.appendChild(self.buildSVGArrows(d, container));
        self.wireClicks(container);
      });
    },
    buildDiagramHTML: function (d, modal) {
      modal = modal || false;
      var maxRow = 0, maxCol = 0, i, n;
      for (i = 0; i < d.nodes.length; i++) {
        if (d.nodes[i].row > maxRow) maxRow = d.nodes[i].row;
        if (d.nodes[i].col > maxCol) maxCol = d.nodes[i].col;
      }
      var rows = maxRow + 1, cols = maxCol + 1;
      var modClass = modal ? ' diagram-modal-body' : '';
      var colSize = modal ? 'minmax(140px, 1fr)' : 'minmax(100px, 1fr)';
      var html = '<div class="diagram-container' + modClass + '">';
      html += '<div class="diagram-header"><h3>' + escapeHtml(d.title) + '</h3><p class="diagram-subtitle">' + escapeHtml(d.subtitle) + '</p></div>';
      html += '<div class="diagram-grid" style="grid-template-columns: repeat(' + cols + ', ' + colSize + '); grid-template-rows: repeat(' + rows + ', auto);">';
      for (i = 0; i < d.nodes.length; i++) {
        n = d.nodes[i];
        var typeClass = 'diagram-node-' + n.type;
        var cls = 'diagram-node ' + typeClass;
        var extra = '';
        if (n.chapter) { cls += ' diagram-clickable'; extra += ' data-chapter="' + n.chapter + '"'; }
        html += '<div class="' + cls + '" style="grid-row: ' + (n.row + 1) + '; grid-column: ' + (n.col + 1) + ';" data-node-id="' + n.id + '" data-row="' + n.row + '" data-col="' + n.col + '"' + extra + '>';
        html += '<div class="diagram-node-label">' + n.label.replace(/\n/g, '<br>') + '</div>';
        if (n.params && n.params.length > 0) {
          html += '<div class="diagram-node-params">' + n.params.map(function (p) { return '<span class="diagram-param">' + escapeHtml(p) + '</span>'; }).join(' ') + '</div>';
        }
        html += '</div>';
      }
      html += '</div></div>';
      return html;
    },
    buildSVGArrows: function (d, container) {
      var grid = container.querySelector('.diagram-grid');
      var containerRect = container.getBoundingClientRect();
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'diagram-arrows');

      var defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      var marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
      marker.setAttribute('id', 'ah-' + d.id);
      marker.setAttribute('markerWidth', '6');
      marker.setAttribute('markerHeight', '5');
      marker.setAttribute('refX', '6');
      marker.setAttribute('refY', '2.5');
      marker.setAttribute('orient', 'auto');
      var poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      poly.setAttribute('points', '0 0, 6 2.5, 0 5');
      poly.setAttribute('fill', 'var(--accent)');
      marker.appendChild(poly);
      defs.appendChild(marker);
      svg.appendChild(defs);

      function edge(el, side) {
        var r = el.getBoundingClientRect();
        var mx = r.left + r.width / 2 - containerRect.left;
        var my = r.top + r.height / 2 - containerRect.top;
        if (side === 'right') return { x: r.right - containerRect.left, y: my };
        if (side === 'left') return { x: r.left - containerRect.left, y: my };
        if (side === 'bottom') return { x: mx, y: r.bottom - containerRect.top };
        return { x: mx, y: r.top - containerRect.top };
      }

      var i, conn, fromEl, toEl;
      for (i = 0; i < d.connections.length; i++) {
        conn = d.connections[i];
        fromEl = grid.querySelector('[data-node-id="' + conn[0] + '"]');
        toEl = grid.querySelector('[data-node-id="' + conn[1] + '"]');
        if (!fromEl || !toEl) continue;

        var fr = parseInt(fromEl.dataset.row, 10);
        var fc = parseInt(fromEl.dataset.col, 10);
        var tr = parseInt(toEl.dataset.row, 10);
        var tc = parseInt(toEl.dataset.col, 10);

        var es, ee;
        if (tc > fc) { es = 'right'; ee = 'left'; }
        else if (tc < fc) { es = 'left'; ee = 'right'; }
        else if (tr > fr) { es = 'bottom'; ee = 'top'; }
        else { es = 'top'; ee = 'bottom'; }

        var p1 = edge(fromEl, es);
        var p2 = edge(toEl, ee);
        var dx = p2.x - p1.x;
        var dy = p2.y - p1.y;
        var dStr;

        if (es === 'right' && ee === 'left' && dx > 0) {
          var c = Math.max(15, dx * 0.4);
          dStr = 'M' + p1.x + ',' + p1.y + ' C' + (p1.x + c) + ',' + p1.y + ' ' + (p2.x - c) + ',' + p2.y + ' ' + p2.x + ',' + p2.y;
        } else if (es === 'left' && ee === 'right' && dx < 0) {
          var c2 = Math.max(15, Math.abs(dx) * 0.4);
          dStr = 'M' + p1.x + ',' + p1.y + ' C' + (p1.x - c2) + ',' + p1.y + ' ' + (p2.x + c2) + ',' + p2.y + ' ' + p2.x + ',' + p2.y;
        } else if (es === 'bottom' && ee === 'top') {
          var c3 = Math.max(10, dy * 0.4);
          dStr = 'M' + p1.x + ',' + p1.y + ' C' + p1.x + ',' + (p1.y + c3) + ' ' + p2.x + ',' + (p2.y - c3) + ' ' + p2.x + ',' + p2.y;
        } else if (es === 'top' && ee === 'bottom') {
          var c4 = Math.max(10, Math.abs(dy) * 0.4);
          dStr = 'M' + p1.x + ',' + p1.y + ' C' + p1.x + ',' + (p1.y - c4) + ' ' + p2.x + ',' + (p2.y + c4) + ' ' + p2.x + ',' + p2.y;
        } else {
          var mx2 = (p1.x + p2.x) / 2;
          var my2 = (p1.y + p2.y) / 2;
          if (Math.abs(dx) > Math.abs(dy)) {
            dStr = 'M' + p1.x + ',' + p1.y + ' L' + mx2 + ',' + p1.y + ' L' + mx2 + ',' + p2.y + ' L' + p2.x + ',' + p2.y;
          } else {
            dStr = 'M' + p1.x + ',' + p1.y + ' L' + p1.x + ',' + my2 + ' L' + p2.x + ',' + my2 + ' L' + p2.x + ',' + p2.y;
          }
        }

        var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', dStr);
        path.setAttribute('stroke', 'var(--accent)');
        path.setAttribute('stroke-width', '1.2');
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke-opacity', '0.6');
        path.setAttribute('marker-end', 'url(#ah-' + d.id + ')');
        svg.appendChild(path);

        if (conn[2]) {
          var lx = (p1.x + p2.x) / 2;
          var ly = (p1.y + p2.y) / 2;
          var tw = conn[2].length * 4.2 + 6;
          var rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          rect.setAttribute('x', lx - tw / 2);
          rect.setAttribute('y', ly - 5);
          rect.setAttribute('width', tw);
          rect.setAttribute('height', 10);
          rect.setAttribute('rx', 2);
          rect.setAttribute('fill', 'var(--surface)');
          rect.setAttribute('stroke', 'var(--border)');
          rect.setAttribute('stroke-width', '0.5');
          svg.appendChild(rect);

          var txt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          txt.setAttribute('x', lx);
          txt.setAttribute('y', ly + 1);
          txt.setAttribute('text-anchor', 'middle');
          txt.setAttribute('dominant-baseline', 'middle');
          txt.setAttribute('fill', 'var(--text-muted)');
          txt.setAttribute('font-size', '7');
          txt.setAttribute('font-family', "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif");
          txt.textContent = conn[2];
          svg.appendChild(txt);
        }
      }
      return svg;
    },
    wireClicks: function (container) {
      container.addEventListener('click', function (e) {
        var node = e.target.closest('.diagram-node');
        if (!node) return;
        var ch = node.dataset.chapter;
        if (ch) { diagrams.closeModal(); nav.goTo(+ch); }
      });
    },
    closeModal: function () {
      dom.diagramModal.classList.add('hidden');
      document.body.style.overflow = '';
    },
  };

  function makeDiagramClick(id) { return function () { diagrams.render(id); }; }

  // ─── Cross-Reference Graph ──────────────────────────────────
  var xrefGraph = {
    rendered: false,
    build: function () {
      var graph = { nodes: [], links: [] };
      var i, j, ch1, ch2, p, params;
      // Build chapter adjacency from shared parameters
      var seen = {};
      for (p in xref.paramToChapters) {
        if (!xref.paramToChapters.hasOwnProperty(p)) continue;
        var chs = xref.paramToChapters[p];
        if (chs.length < 2) continue;
        for (i = 0; i < chs.length; i++) {
          for (j = i + 1; j < chs.length; j++) {
            ch1 = Math.min(chs[i], chs[j]);
            ch2 = Math.max(chs[i], chs[j]);
            var key = ch1 + '-' + ch2;
            if (!seen[key]) { seen[key] = { source: ch1, target: ch2, count: 0 }; }
            seen[key].count++;
          }
        }
      }
      // Only show edges where chapters share 3+ params (significant relationship)
      var nodeSet = {};
      for (key in seen) {
        if (!seen.hasOwnProperty(key)) continue;
        if (seen[key].count < 3) continue;
        graph.links.push({ source: seen[key].source, target: seen[key].target, count: seen[key].count });
        nodeSet[seen[key].source] = true;
        nodeSet[seen[key].target] = true;
      }
      // If too few links, lower threshold
      if (graph.links.length < 5) {
        for (key in seen) {
          if (!seen.hasOwnProperty(key)) continue;
          if (seen[key].count < 2) continue;
          if (graph.links.some(function (l) { return l.source === seen[key].source && l.target === seen[key].target; })) continue;
          graph.links.push({ source: seen[key].source, target: seen[key].target, count: seen[key].count });
          nodeSet[seen[key].source] = true;
          nodeSet[seen[key].target] = true;
        }
      }
      // Build node list
      for (var n in nodeSet) {
        if (!nodeSet.hasOwnProperty(n)) continue;
        var num = parseInt(n, 10);
        var title = getChapterTitle(num);
        var part = 1;
        for (i = 0; i < state.chapters.length; i++) {
          if (state.chapters[i].num === num) { part = state.chapters[i].part; break; }
        }
        graph.nodes.push({ id: num, title: title || 'Ch ' + num, part: part, x: 0, y: 0, vx: 0, vy: 0 });
      }
      return graph;
    },
    render: function (container) {
      var graph = xrefGraph.build();
      if (graph.nodes.length === 0) {
        container.innerHTML = '<div class="search-result-empty">No cross-references found. Load more chapters first.</div>';
        return;
      }
      var width = container.clientWidth || 600;
      var height = 500;
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', width);
      svg.setAttribute('height', height);
      svg.style.display = 'block';
      svg.style.margin = '0 auto';

      // Part colors
      var partColors = ['#58a6ff','#3fb950','#d29922','#f85149','#bc8cff','#79c0ff','#ff7b72','#a5d6ff','#ffc107','#ff6b9d','#7ee787','#c9d1d9','#f0883e'];

      // Initialize positions in a circle
      var cx = width / 2, cy = height / 2, radius = Math.min(width, height) * 0.35;
      var i;
      for (i = 0; i < graph.nodes.length; i++) {
        var angle = (i / graph.nodes.length) * 2 * Math.PI - Math.PI / 2;
        graph.nodes[i].x = cx + radius * Math.cos(angle);
        graph.nodes[i].y = cy + radius * Math.sin(angle);
      }

      // Simple force simulation
      var iterations = 100;
      var repulsion = 800;
      var attraction = 0.005;
      var damping = 0.9;
      var iter, j, k, dx, dy, dist, force;
      for (iter = 0; iter < iterations; iter++) {
        // Repulsion (all pairs)
        for (i = 0; i < graph.nodes.length; i++) {
          for (j = i + 1; j < graph.nodes.length; j++) {
            dx = graph.nodes[j].x - graph.nodes[i].x;
            dy = graph.nodes[j].y - graph.nodes[i].y;
            dist = Math.sqrt(dx * dx + dy * dy) || 1;
            force = repulsion / (dist * dist);
            graph.nodes[i].vx -= force * dx / dist;
            graph.nodes[i].vy -= force * dy / dist;
            graph.nodes[j].vx += force * dx / dist;
            graph.nodes[j].vy += force * dy / dist;
          }
        }
        // Attraction along edges
        for (k = 0; k < graph.links.length; k++) {
          i = -1; j = -1;
          for (var ni = 0; ni < graph.nodes.length; ni++) {
            if (graph.nodes[ni].id === graph.links[k].source) i = ni;
            if (graph.nodes[ni].id === graph.links[k].target) j = ni;
          }
          if (i === -1 || j === -1) continue;
          dx = graph.nodes[j].x - graph.nodes[i].x;
          dy = graph.nodes[j].y - graph.nodes[i].y;
          dist = Math.sqrt(dx * dx + dy * dy) || 1;
          force = attraction * (dist - 80);
          graph.nodes[i].vx += force * dx / dist;
          graph.nodes[i].vy += force * dy / dist;
          graph.nodes[j].vx -= force * dx / dist;
          graph.nodes[j].vy -= force * dy / dist;
        }
        // Apply velocity
        for (i = 0; i < graph.nodes.length; i++) {
          graph.nodes[i].vx *= damping;
          graph.nodes[i].vy *= damping;
          graph.nodes[i].x += graph.nodes[i].vx;
          graph.nodes[i].y += graph.nodes[i].vy;
          // Keep within bounds
          graph.nodes[i].x = Math.max(30, Math.min(width - 30, graph.nodes[i].x));
          graph.nodes[i].y = Math.max(30, Math.min(height - 30, graph.nodes[i].y));
        }
      }

      // Draw edges
      var gEdges = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      for (k = 0; k < graph.links.length; k++) {
        var si = -1, ti = -1;
        for (i = 0; i < graph.nodes.length; i++) {
          if (graph.nodes[i].id === graph.links[k].source) si = i;
          if (graph.nodes[i].id === graph.links[k].target) ti = i;
        }
        if (si === -1 || ti === -1) continue;
        var line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', graph.nodes[si].x);
        line.setAttribute('y1', graph.nodes[si].y);
        line.setAttribute('x2', graph.nodes[ti].x);
        line.setAttribute('y2', graph.nodes[ti].y);
        var opacity = Math.min(0.6, 0.15 + graph.links[k].count * 0.02);
        line.setAttribute('stroke', 'var(--accent)');
        line.setAttribute('stroke-width', Math.min(4, 1 + Math.sqrt(graph.links[k].count) * 0.5));
        line.setAttribute('stroke-opacity', opacity);
        gEdges.appendChild(line);
      }
      svg.appendChild(gEdges);

      // Draw nodes
      var gNodes = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      var tooltip = document.createElement('div');
      tooltip.className = 'graph-tooltip hidden';
      document.body.appendChild(tooltip);

      for (i = 0; i < graph.nodes.length; i++) {
        var n = graph.nodes[i];
        var g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('class', 'graph-node');
        g.dataset.ch = n.id;
        var color = partColors[(n.part - 1) % partColors.length];
        var circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', n.x);
        circle.setAttribute('cy', n.y);
        circle.setAttribute('r', 8);
        circle.setAttribute('fill', color);
        circle.setAttribute('stroke', 'var(--bg-color)');
        circle.setAttribute('stroke-width', '2');
        g.appendChild(circle);
        var label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        label.setAttribute('x', n.x + 12);
        label.setAttribute('y', n.y + 4);
        label.setAttribute('fill', 'var(--text-secondary)');
        label.setAttribute('font-size', '10');
        label.setAttribute('font-family', "'SF Mono','Consolas',monospace");
        label.textContent = n.id;
        g.appendChild(label);

        g.addEventListener('mouseenter', function (e) {
          var ch = this.dataset.ch;
          var title = getChapterTitle(parseInt(ch, 10));
          tooltip.textContent = 'Ch ' + ch + ': ' + title;
          tooltip.classList.remove('hidden');
        });
        g.addEventListener('mousemove', function (e) {
          tooltip.style.left = (e.pageX + 12) + 'px';
          tooltip.style.top = (e.pageY - 6) + 'px';
        });
        g.addEventListener('mouseleave', function () {
          tooltip.classList.add('hidden');
        });
        g.addEventListener('click', function () {
          var ch = parseInt(this.dataset.ch, 10);
          if (ch) { setActiveTab('chapters'); nav.goTo(ch); }
        });

        gNodes.appendChild(g);
      }
      svg.appendChild(gNodes);

      // Legend
      var legend = document.createElement('div');
      legend.className = 'graph-legend';
      var partNames = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII'];
      for (i = 0; i < Math.min(13, partNames.length); i++) {
        var item = document.createElement('span');
        item.className = 'graph-legend-item';
        var dot = document.createElement('span');
        dot.style.cssText = 'width:8px;height:8px;border-radius:50%;display:inline-block;background:' + partColors[i];
        item.appendChild(dot);
        item.appendChild(document.createTextNode('Part ' + partNames[i]));
        legend.appendChild(item);
      }
      container.innerHTML = '';
      container.appendChild(svg);
      container.appendChild(legend);
    },
  };

  // ─── DTC Browser ────────────────────────────────────────────
  var dtcBrowser = {
    all: [],
    load: function () {
      return loadFile(DTC_FILE).then(function (text) {
        dtcBrowser.all = JSON.parse(text);
        dtcBrowser.renderList();
      }).catch(function () {});
    },
    renderList: function () {
      dom.dtcList.innerHTML = '';
      var q = state.dtcFilter.toUpperCase();
      var filtered = dtcBrowser.all;
      if (q) {
        filtered = [];
        var i;
        for (i = 0; i < dtcBrowser.all.length; i++) {
          var d = dtcBrowser.all[i];
          if (d.code.indexOf(q) !== -1 || d.system.toUpperCase().indexOf(q) !== -1 || d.description.toUpperCase().indexOf(q) !== -1) {
            filtered.push(d);
          }
        }
      }
      if (filtered.length === 0) { dom.dtcList.innerHTML = '<div class="search-result-empty">No matching DTCs. Try a different search.</div>'; return; }
      var i, d, el;
      for (i = 0; i < filtered.length; i++) {
        d = filtered[i];
        el = document.createElement('div'); el.className = 'dtc-item';
        el.innerHTML = '<span class="dtc-code">' + d.code + '</span><span class="dtc-system">' + escapeHtml(d.system) + '</span><span class="dtc-severity dtc-sev-' + d.severity + '"></span>';
        el.addEventListener('click', makeDTCClick(d.code));
        dom.dtcList.appendChild(el);
      }
    },
    showDetail: function (code) {
      var dtc = null, i;
      for (i = 0; i < dtcBrowser.all.length; i++) { if (dtcBrowser.all[i].code === code) { dtc = dtcBrowser.all[i]; break; } }
      if (!dtc) return;

      updateBreadcrumbs('dtc', code, dtc.description);

      var items = dom.dtcList.querySelectorAll('.dtc-item');
      for (i = 0; i < items.length; i++) items[i].classList.remove('active');
      var idx = -1;
      for (i = 0; i < dtcBrowser.all.length; i++) { if (dtcBrowser.all[i].code === code) { idx = i; break; } }
      if (idx >= 0 && items[idx]) items[idx].classList.add('active');

      var html = '<div class="dtc-detail">';
      html += '<div class="dtc-detail-header"><span class="dtc-detail-code">' + dtc.code + '</span><span class="tc-diff tc-diff-' + (dtc.severity === 'high' ? 'advanced' : dtc.severity === 'medium' ? 'intermediate' : 'beginner') + '">' + dtc.severity + '</span></div>';
      html += '<div class="dtc-detail-system">' + escapeHtml(dtc.system) + '</div>';
      html += '<div class="dtc-detail-body">';
      html += '<div class="dtc-field"><span class="dtc-field-label">Description:</span><span>' + escapeHtml(dtc.description) + '</span></div>';
      html += '<div class="dtc-field"><span class="dtc-field-label">Probable Cause:</span><span>' + escapeHtml(dtc.probableCause) + '</span></div>';
      html += '<div class="dtc-field"><span class="dtc-field-label">Action:</span><span>' + escapeHtml(dtc.action) + '</span></div>';
      if (dtc.params && dtc.params.length > 0) {
        html += '<div class="dtc-field"><span class="dtc-field-label">Related Parameters:</span><span class="tc-params">' + dtc.params.map(function (p) { return '<span class="tc-param-chip" data-param="' + escapeHtml(p) + '">' + escapeHtml(p) + '</span>'; }).join('') + '</span></div>';
      }
      if (dtc.chapter) {
        var t = getChapterTitle(dtc.chapter);
        if (t) html += '<div class="dtc-field"><span class="dtc-field-label">Related Chapter:</span><a href="#" class="tc-ch-link" data-ch="' + dtc.chapter + '">Ch ' + dtc.chapter + ': ' + escapeHtml(t) + '</a></div>';
      }
      if (dtc.testCase) {
        html += '<div class="dtc-field"><span class="dtc-field-label">Related Test Case:</span><a href="#" class="dtc-tc-link" data-tc="' + dtc.testCase + '">' + escapeHtml(dtc.testCase) + '</a></div>';
      }
      html += '</div></div>';
      dom.dtcDetail.innerHTML = html;

      // Wire links
      var chips = dom.dtcDetail.querySelectorAll('.tc-param-chip');
      for (i = 0; i < chips.length; i++) {
        chips[i].addEventListener('click', function () { dom.searchInput.value = this.dataset.param; state.query = this.dataset.param; dom.searchInput.focus(); dom.searchInput.dispatchEvent(new Event('input')); });
      }
      var chLink = dom.dtcDetail.querySelector('.tc-ch-link');
      if (chLink) chLink.addEventListener('click', function (e) { e.preventDefault(); nav.goTo(+this.dataset.ch); });
      var tcLink = dom.dtcDetail.querySelector('.dtc-tc-link');
      if (tcLink) tcLink.addEventListener('click', function (e) { e.preventDefault(); setActiveTab('test-cases'); testCases.showDetail(this.dataset.tc); });
    },
  };

  function makeDTCClick(code) { return function () { dtcBrowser.showDetail(code); }; }

  // ─── Parameter Search ───────────────────────────────────────
  var paramSearch = {
    all: [],
    knownParams: [],
    descriptions: {},
    byName: {},
    load: function () {
      return loadFile(PARAMS_FILE).then(function (text) {
        paramSearch.all = JSON.parse(text);
        paramSearch.knownParams = [];
        paramSearch.descriptions = {};
        paramSearch.byName = {};
        var i, p;
        for (i = 0; i < paramSearch.all.length; i++) {
          p = paramSearch.all[i];
          paramSearch.knownParams.push(p.name);
          paramSearch.descriptions[p.name] = p.desc || '';
          paramSearch.byName[p.name] = p;
        }
      }).catch(function () {});
    },
    search: function (q) {
      if (!q.trim()) { dom.paramResults.innerHTML = '<div class="param-hint">Type a parameter name</div>'; return; }
      var upper = q.toUpperCase();
      var results = [], i, p;
      for (i = 0; i < paramSearch.knownParams.length; i++) {
        p = paramSearch.knownParams[i];
        if (p.indexOf(upper) !== -1) results.push(paramSearch.byName[p]);
      }
      if (results.length === 0) { dom.paramResults.innerHTML = '<div class="search-result-empty">No matching parameters.</div>'; return; }
      var html = '';
      for (i = 0; i < results.length; i++) {
        p = results[i];
        html += '<div class="param-result-item">';
        html += '<span class="param-name" data-param="' + escapeHtml(p.name) + '">' + escapeHtml(p.name) + '</span>';
        if (p.desc) html += '<span class="param-desc"> — ' + escapeHtml(p.desc) + '</span>';
        html += '<span class="param-meta">';
        if (p.unit) html += ' [' + escapeHtml(p.unit) + ']';
        if (p.subsystem) html += ' <span class="param-subsystem">' + escapeHtml(p.subsystem) + '</span>';
        html += '</span>';
        html += '</div>';
      }
      dom.paramResults.innerHTML = html;
      var items = dom.paramResults.querySelectorAll('.param-name');
      for (i = 0; i < items.length; i++) {
        items[i].addEventListener('click', function () {
          dom.searchInput.value = this.dataset.param; state.query = this.dataset.param;
          dom.searchInput.focus(); dom.searchInput.dispatchEvent(new Event('input'));
        });
      }
    },
  };

  // ─── Bookmarks ──────────────────────────────────────────────
  var bookmarks = {
    load: function () {
      try { state.bookmarks = JSON.parse(localStorage.getItem('mg1-bookmarks') || '[]'); } catch (e) { state.bookmarks = []; }
      bookmarks.render();
    },
    save: function () {
      localStorage.setItem('mg1-bookmarks', JSON.stringify(state.bookmarks));
      bookmarks.render();
    },
    add: function () {
      if (state.currentChapter === null) return;
      var i;
      for (i = 0; i < state.bookmarks.length; i++) { if (state.bookmarks[i].ch === state.currentChapter) return; }
      var title = getChapterTitle(state.currentChapter);
      state.bookmarks.push({ ch: state.currentChapter, title: title, ts: Date.now() });
      bookmarks.save();
      dom.statusText.textContent = 'Bookmarked Ch ' + state.currentChapter;
      setTimeout(function () { dom.statusText.textContent = state.chapters.length + ' chapters loaded'; }, 1500);
    },
    remove: function (ch) {
      state.bookmarks = state.bookmarks.filter(function (b) { return b.ch !== ch; });
      bookmarks.save();
    },
    clear: function () {
      state.bookmarks = [];
      bookmarks.save();
    },
    render: function () {
      dom.bmList.innerHTML = '';
      if (state.bookmarks.length === 0) {
        dom.bmList.innerHTML = '<div class="search-result-empty">No bookmarks yet. Press Ctrl+B to bookmark the current chapter.</div>';
        return;
      }
      var i, b, el;
      for (i = 0; i < state.bookmarks.length; i++) {
        b = state.bookmarks[i];
        el = document.createElement('div'); el.className = 'bm-item';
        el.innerHTML = '<span class="bm-icon">\u2605</span><span class="bm-title">' + escapeHtml(b.title) + '</span><span class="bm-remove" title="Remove bookmark">\u00D7</span>';
        el.addEventListener('click', function (e) {
          if (e.target.classList.contains('bm-remove')) return;
          nav.goTo(+this.dataset.ch);
        });
        el.dataset.ch = b.ch;
        var rm = el.querySelector('.bm-remove');
        rm.addEventListener('click', function (e) { e.stopPropagation(); bookmarks.remove(+this.parentElement.dataset.ch); });
        dom.bmList.appendChild(el);
      }
    },
  };

  // ─── Cross-Reference Engine ─────────────────────────────────
  var xref = {
    // parameter → [chapters, test cases, DTCs] relationships
    paramToChapters: {},
    paramToTestCases: {},
    paramToDTCs: {},

    build: function () {
      // Build from search index
      var i, j, text, params, p;
      for (i = 0; i < searchEngine.index.length; i++) {
        text = searchEngine.index[i].text;
        // Find parameters mentioned in chapter text
        for (j = 0; j < paramSearch.knownParams.length; j++) {
          p = paramSearch.knownParams[j];
          if (text.indexOf(p) !== -1) {
            if (!xref.paramToChapters[p]) xref.paramToChapters[p] = [];
            if (xref.paramToChapters[p].indexOf(searchEngine.index[i].ch) === -1) {
              xref.paramToChapters[p].push(searchEngine.index[i].ch);
            }
          }
        }
      }
      // Build from test cases
      for (i = 0; i < testCases.all.length; i++) {
        var tc = testCases.all[i];
        if (tc.parameters) {
          for (j = 0; j < tc.parameters.length; j++) {
            p = tc.parameters[j];
            if (!xref.paramToTestCases[p]) xref.paramToTestCases[p] = [];
            xref.paramToTestCases[p].push(tc.id);
          }
        }
      }
      // Build from DTCs
      for (i = 0; i < dtcBrowser.all.length; i++) {
        var dtc = dtcBrowser.all[i];
        if (dtc.params) {
          for (j = 0; j < dtc.params.length; j++) {
            p = dtc.params[j];
            if (!xref.paramToDTCs[p]) xref.paramToDTCs[p] = [];
            if (xref.paramToDTCs[p].indexOf(dtc.code) === -1) xref.paramToDTCs[p].push(dtc.code);
          }
        }
      }
    },

    lookupParam: function (param) {
      return {
        chapters: xref.paramToChapters[param] || [],
        testCases: xref.paramToTestCases[param] || [],
        dtcs: xref.paramToDTCs[param] || [],
      };
    },
  };

  // ─── Keyboard Shortcuts ─────────────────────────────────────
  function setupKeyboard() {
    document.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        if (e.key === 'Escape') {
          if (!dom.findBar.classList.contains('hidden')) { hideFind(); dom.searchInput.focus(); return; }
          if (e.target === dom.searchInput) { dom.searchInput.value = ''; state.query = ''; dom.searchInput.blur(); hideSearchResults(); return; }
          e.target.blur(); return;
        }
        if (e.key === 'Enter' && e.target === dom.findInput) { e.preventDefault(); if (e.shiftKey) findPrev(); else findNext(); return; }
        return;
      }
      switch (e.key) {
        case 'ArrowLeft': if (e.ctrlKey) { e.preventDefault(); nav.prev(); } break;
        case 'ArrowRight': if (e.ctrlKey) { e.preventDefault(); nav.next(); } break;
        case 'f': case 'F': if (e.ctrlKey || e.metaKey) { e.preventDefault(); if (e.shiftKey) { dom.searchInput.focus(); dom.searchInput.select(); } else { showFind(); } } break;
        case 'p': case 'P': if (e.ctrlKey || e.metaKey) { e.preventDefault(); window.print(); } break;
        case 'd': case 'D': if (e.ctrlKey) { e.preventDefault(); theme.toggle(); } break;
        case 'b': case 'B': if (e.ctrlKey) { e.preventDefault(); bookmarks.add(); } break;
        case '?': if (!e.ctrlKey && !e.metaKey) showHelp(); break;
        case 'Escape': hideFind(); if (!dom.helpDialog.classList.contains('hidden')) hideHelp(); if (!dom.tcModal.classList.contains('hidden')) closeTCModal(); if (!dom.diagramModal.classList.contains('hidden')) diagrams.closeModal(); break;
        case '1': if (e.ctrlKey) { e.preventDefault(); setActiveTab('chapters'); } break;
        case '2': if (e.ctrlKey) { e.preventDefault(); setActiveTab('test-cases'); } break;
        case '3': if (e.ctrlKey) { e.preventDefault(); setActiveTab('diagrams'); } break;
        case '4': if (e.ctrlKey) { e.preventDefault(); setActiveTab('dtc'); } break;
        case '5': if (e.ctrlKey) { e.preventDefault(); setActiveTab('params'); } break;
        case '6': if (e.ctrlKey) { e.preventDefault(); setActiveTab('bookmarks'); } break;
        case '\\': if (e.ctrlKey) { e.preventDefault(); toggleSidebar(); } break;
      }
    });
  }

  // ─── Sidebar Toggle (mobile) ────────────────────────────────
  var sidebarOverlay = null;

  function toggleSidebar() {
    var sidebar = dom.sidebar;
    var overlay = G('sidebar-overlay');
    if (!sidebar) return;
    var isOpen = sidebar.classList.contains('open');
    if (isOpen) {
      sidebar.classList.remove('open');
      if (overlay) overlay.classList.remove('visible');
      document.body.style.overflow = '';
    } else {
      sidebar.classList.add('open');
      if (overlay) overlay.classList.add('visible');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeSidebar() {
    var sidebar = dom.sidebar;
    var overlay = G('sidebar-overlay');
    if (!sidebar) return;
    sidebar.classList.remove('open');
    if (overlay) overlay.classList.remove('visible');
    document.body.style.overflow = '';
  }

  // ─── Touch Swipe Navigation ──────────────────────────────────
  var touchStartX = 0, touchStartY = 0, touchEndX = 0, touchEndY = 0;
  var swiping = false;

  function setupSwipe() {
    var content = dom.content;
    if (!content) return;
    content.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      var sidebar = dom.sidebar;
      if (sidebar && sidebar.classList.contains('open')) return; // don't swipe while sidebar open
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchEndX = touchStartX;
      touchEndY = touchStartY;
      swiping = true;
    }, { passive: true });

    content.addEventListener('touchmove', function (e) {
      if (!swiping || e.touches.length !== 1) return;
      touchEndX = e.touches[0].clientX;
      touchEndY = e.touches[0].clientY;
    }, { passive: true });

    content.addEventListener('touchend', function (e) {
      if (!swiping) return;
      swiping = false;
      var dx = touchEndX - touchStartX;
      var dy = touchEndY - touchStartY;
      // Strict: horizontal swipe must be >100px AND at least 2x the vertical movement
      if (Math.abs(dx) < 100 || Math.abs(dx) < Math.abs(dy) * 2) return;
      // Prevent swipe if content is scrollable and not at edge
      var el = content;
      var atTop = el.scrollTop <= 0;
      var atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 5;
      // Swiping right = prev chapter: only if at top of current chapter
      if (dx > 0 && !atTop) return;
      // Swiping left = next chapter: only if at bottom of current chapter
      if (dx < 0 && !atBottom) return;
      if (dx > 0) {
        nav.prev();
      } else {
        nav.next();
      }
    }, { passive: true });
  }

  // ─── Help Dialog ────────────────────────────────────────────
  function showHelp() { dom.helpDialog.classList.remove('hidden'); }
  function hideHelp() { dom.helpDialog.classList.add('hidden'); }

  function closeTCModal() { dom.tcModal.classList.add('hidden'); document.body.style.overflow = ''; }

  // ─── Sidebar Resize ─────────────────────────────────────────
  function setupResize() {
    var isResizing = false, startX, startWidth;
    var onStart = function (e) {
      isResizing = true; dom.resizeHandle.classList.add('active');
      startX = e.clientX || (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
      startWidth = dom.sidebar.getBoundingClientRect().width;
      document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none';
    };
    var onMove = function (e) {
      if (!isResizing) return;
      var x = e.clientX || (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
      dom.sidebar.style.width = Math.max(200, Math.min(500, startWidth + x - startX)) + 'px';
    };
    var onStop = function () {
      if (!isResizing) return; isResizing = false; dom.resizeHandle.classList.remove('active');
      document.body.style.cursor = ''; document.body.style.userSelect = '';
      if (dom.sidebar.style.width) localStorage.setItem('mg1-sidebar-width', dom.sidebar.style.width);
    };
    dom.resizeHandle.addEventListener('mousedown', onStart);
    document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onStop);
    dom.resizeHandle.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: true }); document.addEventListener('touchend', onStop, { passive: true });
    var saved = localStorage.getItem('mg1-sidebar-width');
    if (saved) dom.sidebar.style.width = saved;
  }

  // ─── Events ─────────────────────────────────────────────────
  function bindEvents() {
    var searchTimer;

    // Hamburger button
    var ham = G('hamburger-btn');
    if (ham) ham.addEventListener('click', toggleSidebar);

    // Sidebar overlay click closes drawer
    var ov = G('sidebar-overlay');
    if (ov) ov.addEventListener('click', closeSidebar);

    // Mobile bottom nav
    var mobPrev = G('mobile-btn-prev');
    var mobNext = G('mobile-btn-next');
    var mobTOC = G('mobile-btn-toc');
    if (mobPrev) mobPrev.addEventListener('click', nav.prev);
    if (mobNext) mobNext.addEventListener('click', nav.next);
    if (mobTOC) mobTOC.addEventListener('click', function () { closeSidebar(); setActiveTab('chapters'); toggleSidebar(); });

    // Touch swipe
    setupSwipe();

    // Window resize: close sidebar drawer on resize to desktop + redraw diagrams
    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (window.innerWidth > 768) closeSidebar();
        // Redraw diagram arrows if visible
        var diagContainer = dom.diagramView.querySelector('.diagram-container');
        if (diagContainer && state.currentDiagram) {
          var svgOld = diagContainer.querySelector('.diagram-arrows');
          if (svgOld) svgOld.remove();
          diagContainer.appendChild(diagrams.buildSVGArrows(
            diagrams.all.find(function (x) { return x.id === state.currentDiagram; }),
            diagContainer
          ));
        }
      }, 300);
    });
    dom.searchInput.addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        var q = dom.searchInput.value; state.query = q;
        if (q.trim()) {
          // Lazy load search index on first search
          searchEngine.loadIndex().then(function () {
            searchEngine.query(q); showSearchResults(); refreshSearchResultsList();
            if (state.currentChapter !== null) { dom.contentArea.innerHTML = ''; loader.showChapter(state.currentChapter, q); }
          });
        } else {
          hideSearchResults(); state.searchResults = []; dom.searchCount.textContent = '';
          dom.contentArea.innerHTML = ''; if (state.currentChapter !== null) loader.showChapter(state.currentChapter);
        }
      }, 200);
    });
    dom.searchRegexBtn.addEventListener('click', function () { state.regexMode = !state.regexMode; dom.searchRegexBtn.classList.toggle('active'); dom.searchInput.focus(); dom.searchInput.dispatchEvent(new Event('input')); });
    dom.searchCaseBtn.addEventListener('click', function () { state.caseSensitive = !state.caseSensitive; dom.searchCaseBtn.classList.toggle('active'); dom.searchInput.focus(); dom.searchInput.dispatchEvent(new Event('input')); });
    dom.themeToggle.addEventListener('click', theme.toggle);
    dom.btnPrev.addEventListener('click', nav.prev);
    dom.btnNext.addEventListener('click', nav.next);
    G('btn-print').addEventListener('click', function () { window.print(); });

    dom.findInput.addEventListener('input', function () { doFind(dom.findInput.value); });
    dom.findPrev.addEventListener('click', findPrev); dom.findNext.addEventListener('click', findNext); dom.findClose.addEventListener('click', hideFind);

    dom.searchInput.addEventListener('keydown', function (e) {
      if (state.searchResults.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault(); state.searchResultIndex = Math.min(state.searchResultIndex + 1, state.searchResults.length - 1); refreshSearchResultsList();
        var items = dom.searchResults.querySelectorAll('.search-result-item');
        if (items[state.searchResultIndex]) items[state.searchResultIndex].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault(); state.searchResultIndex = Math.max(state.searchResultIndex - 1, 0); refreshSearchResultsList();
        var items = dom.searchResults.querySelectorAll('.search-result-item');
        if (items[state.searchResultIndex]) items[state.searchResultIndex].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        e.preventDefault(); var r = state.searchResults[state.searchResultIndex];
        if (r) { state.query = dom.searchInput.value; nav.goTo(r.ch); hideSearchResults(); }
      }
    });

    dom.tcFilter.addEventListener('change', function () { state.testCaseFilter = dom.tcFilter.value; testCases.renderList(); });

    var paramTimer;
    dom.paramInput.addEventListener('input', function () { clearTimeout(paramTimer); paramTimer = setTimeout(function () { paramSearch.search(dom.paramInput.value); }, 150); });

    var dtcTimer;
    dom.dtcInput.addEventListener('input', function () { clearTimeout(dtcTimer); dtcTimer = setTimeout(function () { state.dtcFilter = dom.dtcInput.value; dtcBrowser.renderList(); }, 150); });

    dom.helpToggle.addEventListener('click', showHelp); dom.helpClose.addEventListener('click', hideHelp);
    dom.helpDialog.addEventListener('click', function (e) { if (e.target === dom.helpDialog) hideHelp(); });
    dom.tcModalClose.addEventListener('click', closeTCModal);
    dom.tcModal.addEventListener('click', function (e) { if (e.target === dom.tcModal) closeTCModal(); });
    dom.diagramModalClose.addEventListener('click', function () { diagrams.closeModal(); });
    dom.diagramModal.addEventListener('click', function (e) { if (e.target === dom.diagramModal) diagrams.closeModal(); });

    dom.bmClear.addEventListener('click', function () { if (confirm('Clear all bookmarks?')) bookmarks.clear(); });

    // Cross-reference graph toggle
    G('toggle-xref-graph').addEventListener('click', function () {
      if (diagrams.all.length > 0 && state.activeTab === 'diagrams') {
        // Show graph in diagram view
        var container = dom.diagramView;
        container.innerHTML = '<div class="xref-graph-container"></div>';
        xrefGraph.render(container.querySelector('.xref-graph-container'));
      }
    });

    // TOC filter
    var tocFilterTimer;
    dom.tocFilter.addEventListener('input', function () {
      clearTimeout(tocFilterTimer);
      tocFilterTimer = setTimeout(function () { filterTOC(dom.tocFilter.value); }, 150);
    });

    // Intercept chapter link clicks in content area
    dom.contentArea.addEventListener('click', function (e) {
      var el = e.target.closest('a');
      if (!el) return;
      var href = el.getAttribute('href');
      if (!href) return;
      var m = href.match(/^ch(\d+)\.html$/);
      if (m) {
        e.preventDefault();
        nav.goTo(+m[1]);
      }
    });
  }

  function $$(s) { return document.querySelectorAll(s); }

  // ─── Init ───────────────────────────────────────────────────
  function init() {
    cacheDom();
    theme.init();
    // Pre-initialize mermaid if available
    if (typeof mermaid !== 'undefined') {
      try { mermaid.initialize({ startOnLoad: false, theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'default', securityLevel: 'loose' }); } catch (e) {}
    }
    setupKeyboard();
    setupResize();
    bindEvents();

    loadFile(TOC_FILE).then(function (text) {
      state.chapters = JSON.parse(text);
      buildTOC();
      dom.loading.classList.add('hidden');
      bookmarks.load();
      // Build cross-reference
      xref.build();

      dom.statusText.textContent = state.chapters.length + ' chapters loaded';

      // Check hash
      if (window.location.hash) {
        var match = window.location.hash.match(/ch(\d+)/);
        if (match) { var ch = parseInt(match[1], 10); if (ch >= 1 && nav.getChIndex(ch) !== -1) loader.showChapter(ch); }
      }
    }).catch(function (e) {
      console.error('Init failed:', e);
      dom.loading.innerHTML = '<p style="color:var(--critical-border)">Failed to initialize. Run convert_docx.py first.</p>';
    });
  }

  document.addEventListener('DOMContentLoaded', init);

  // Expose to global scope for PyQt toolbar runJavaScript() calls
  window.nav = nav;
  window.theme = theme;
  window.bookmarks = bookmarks;
  window.setActiveTab = setActiveTab;
})();
