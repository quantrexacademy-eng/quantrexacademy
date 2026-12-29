/* Quantrex Academy — Dedicated NCERT Section Controller v2 (ExamGOAL+ Flagship UI, 13 PCMB Books, Open Access) */
(function () {
  "use strict";

  var CATALOG_URL = "data/ncert/catalog.json?v=qxncert12";
  var catalogCache = null;
  var chapterCache = {};
  var state = {
    view: "shelf",       // "shelf" | "book" | "practice"
    filter: "All",       // "All" | "Class 11" | "Class 12" | "Physics" | "Chemistry" | "Mathematics" | "Biology"
    bookId: null,
    unit: "All",
    chapterId: null,
    section: "exemplar", // "exemplar" | "exercise"
    subFilter: "All",    // "All" | "single" | "multi" | "subjective"
    diffFilter: "All",   // "All" | "Easy" | "Medium" | "Hard"
    qIndex: 0,
    showSol: false,
    paletteOpen: false,
    multiSel: {},
    answers: {},         // { [qKey]: { selected: string[], checked: boolean, correct: boolean } }
    viewed: {},          // { [qKey]: true }
    bookmarks: {}        // { [qKey]: true }
  };


  /* LOU-3: lightweight Web Audio feedback for option selection (no media files). */
  var SOUND_KEY = "qx_ncert_sound";
  var qxAudioCtx = null;
  function soundEnabled() {
    try { return localStorage.getItem(SOUND_KEY) !== "0"; } catch (e) { return true; }
  }
  function setSoundEnabled(on) {
    try { localStorage.setItem(SOUND_KEY, on ? "1" : "0"); } catch (e) {}
  }
  function getAudioCtx() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!qxAudioCtx) { try { qxAudioCtx = new AC(); } catch (e) { return null; } }
    if (qxAudioCtx.state === "suspended" && qxAudioCtx.resume) { try { qxAudioCtx.resume(); } catch (e) {} }
    return qxAudioCtx;
  }
  function qxTone(ctx, o) {
    var t0 = ctx.currentTime + (o.at || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + o.dur);
    var peak = o.gain == null ? 0.12 : o.gain;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + (o.attack || 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    var node = osc;
    if (o.lowpass) {
      var f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(o.lowpass, t0);
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.03);
  }
  function playNcertSound(kind) {
    if (!soundEnabled()) return;
    try {
      var ctx = getAudioCtx();
      if (!ctx) return;
      if (kind === "correct") {
        // warm rising two-note chime
        qxTone(ctx, { freq: 783.99, dur: 0.18, type: "sine", gain: 0.13 });
        qxTone(ctx, { freq: 1567.98, dur: 0.14, type: "sine", gain: 0.025 });
        qxTone(ctx, { freq: 1046.5, at: 0.12, dur: 0.34, type: "sine", gain: 0.14 });
        qxTone(ctx, { freq: 2093, at: 0.12, dur: 0.26, type: "sine", gain: 0.022 });
      } else if (kind === "wrong") {
        // short, soft two-tone low buzzer
        qxTone(ctx, { freq: 196, dur: 0.13, type: "square", gain: 0.05, lowpass: 900, attack: 0.006 });
        qxTone(ctx, { freq: 146.83, at: 0.12, dur: 0.2, type: "square", gain: 0.055, lowpass: 800, attack: 0.006 });
        qxTone(ctx, { freq: 98, at: 0.12, dur: 0.2, type: "triangle", gain: 0.05, attack: 0.006 });
      } else {
        // subtle soft click/pop for multi-correct selection
        qxTone(ctx, { freq: 640, to: 980, dur: 0.055, type: "triangle", gain: 0.06, attack: 0.004 });
      }
    } catch (e) {}
  }
  function soundToggleHtml() {
    var on = soundEnabled();
    var label = on ? "Mute answer sounds" : "Unmute answer sounds";
    return '<button type="button" class="qx-ncert-sound-btn' + (on ? "" : " is-muted") + '" data-ncert-sound="1" aria-pressed="' + (on ? "true" : "false") + '" aria-label="' + label + '" title="' + label + '">' +
      '<svg class="qx-ncert-snd-on" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>' +
      '<svg class="qx-ncert-snd-off" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>' +
    "</button>";
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Strip stray PDF extraction timestamps and normalize whitespace
  function cleanText(raw) {
    return String(raw == null ? "" : raw)
      .replace(/\r\n?/g, "\n")
      .replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}:\d{2}\b/g, "")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/[ \t]+([,;:.?!])/g, "$1")
      .trim();
  }

  // Enhance raw inline math expressions strictly outside existing $...$ / $$...$$ spans
  function enhanceMathOutsideDollars(raw) {
    var s = cleanText(raw);
    if (!s) return "";
    var parts = s.split(/(\$\$[\s\S]+?\$\$|\$[^$]+\$)/g);
    for (var i = 0; i < parts.length; i++) {
      var seg = parts[i];
      if (!seg || seg.charAt(0) === "$") continue;

      // Scientific notation: 3 x 10^15 or 5.0 × 10^-2
      seg = seg.replace(/(\d+(?:\.\d+)?)\s*[×x]\s*10\^\{?(-?\d+)\}?/g, function (_, a, b) {
        return "$" + a + " \\times 10^{" + b + "}$";
      });
      // Bare power of 10: 10^-10, 10^8
      seg = seg.replace(/\b10\^\{?(-?\d+)\}?/g, function (_, b) {
        return "$10^{" + b + "}$";
      });
      // Units with exponent: m^-1, s^-2, cm^3
      seg = seg.replace(/\b(m|cm|mm|nm|km|s|kg|mol|L|J|K)\^\{?(-?\d+)\}?/g, function (_, u, p) {
        return "$\\text{" + u + "}^{" + p + "}$";
      });
      // Quantum numbers & short variable equations: n=1, l =2, m = -1, s = +1/2
      seg = seg.replace(/\b([nlms])\s*=\s*([+-]?\d+(?:\/\d+)?)\b/g, function (_, v, val) {
        return "$" + v + " = " + val + "$";
      });
      // Clean semicolon between adjacent quantum equations: $n = 3$; $l = 1$ -> $n = 3$, $l = 1$
      seg = seg.replace(/(\$[^$]+\$)\s*;\s*(\$[^$]+\$)/g, "$1, $2");
      // Simple algebraic square in set-builder/equations like x2 = x -> $x^2 = x$
      seg = seg.replace(/\b([xyz])2\s*=\s*([xyz0-9]+)\b/g, function (_, v, rhs) {
        return "$" + v + "^2 = " + rhs + "$";
      });

      parts[i] = seg;
    }
    return parts.join("");
  }

  // Format simple markdown bold/italic outside of $...$ math spans + orbital pill highlight
  function fmtRich(raw, opts) {
    var enhanced = (opts && opts.noMathEnhance) ? cleanText(raw) : enhanceMathOutsideDollars(raw);
    var s = esc(enhanced);
    var parts = s.split(/(\$\$[\s\S]+?\$\$|\$[^$]+\$)/g);
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].charAt(0) === "$") continue;
      parts[i] = parts[i]
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");
    }
    return parts.join("");
  }

  // Detect and split inline sub-parts: (a)...(b)...(c)... or (i)...(ii)...(iii)...
  function splitSubparts(raw) {
    var s = cleanText(raw);
    if (!s) return null;

    var sets = [
      ["a", "b", "c", "d", "e", "f", "g", "h"],
      ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"]
    ];

    for (var si = 0; si < sets.length; si++) {
      var labels = sets[si];
      var re = new RegExp("(?:^|[\\s.;:])\\((" + labels.join("|") + ")\\)\\s+", "gi");
      var matches = [];
      var m;
      while ((m = re.exec(s)) !== null) {
        var lbl = m[1].toLowerCase();
        var tokenStart = m.index + m[0].indexOf("(");
        matches.push({ label: lbl, start: tokenStart, contentStart: m.index + m[0].length });
      }
      if (matches.length < 2) continue;

      // Verify sequential starting from labels[0], labels[1]
      var seq = [];
      var expectedIdx = 0;
      for (var mi = 0; mi < matches.length; mi++) {
        if (matches[mi].label === labels[expectedIdx]) {
          seq.push(matches[mi]);
          expectedIdx++;
          if (expectedIdx >= labels.length) break;
        }
      }
      if (seq.length < 2) continue;

      var intro = s.slice(0, seq[0].start).replace(/[;:\s]+$/, "").trim();
      var items = [];
      var valid = true;
      for (var k = 0; k < seq.length; k++) {
        var end = (k + 1 < seq.length) ? seq[k + 1].start : s.length;
        var body = s.slice(seq[k].contentStart, end).replace(/[;,\s]+$/, "").trim();
        // Avoid splitting short answer lists like "(i), (iv), (v) are sets."
        if (!body || /^(?:,|and\b|or\b)/i.test(body)) {
          valid = false;
          break;
        }
        items.push({ label: seq[k].label, text: body });
      }
      if (valid && items.length >= 2) {
        return { intro: intro, items: items };
      }
    }
    return null;
  }

  function formatQuestionHtml(raw) {
    var parsed = splitSubparts(raw);
    if (!parsed) {
      return '<div class="qx-ncert-qpara">' + fmtRich(raw) + "</div>";
    }
    var html = "";
    if (parsed.intro) {
      html += '<div class="qx-ncert-qintro">' + fmtRich(parsed.intro) + "</div>";
    }
    html += '<div class="qx-ncert-subparts">' + parsed.items.map(function (it) {
      return (
        '<div class="qx-ncert-subpart">' +
          '<span class="qx-ncert-sub-badge">' + esc(it.label) + "</span>" +
          '<div class="qx-ncert-sub-text">' + fmtRich(it.text) + "</div>" +
        "</div>"
      );
    }).join("") + "</div>";
    return html;
  }

  function formatAnswerHtml(raw) {
    var cleaned = cleanText(raw);
    if (!cleaned) return "";

    var lines = cleaned.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (lines.length > 1) {
      return '<div class="qx-ncert-ans-lines">' + lines.map(function (line) {
        var pm = line.match(/^\*\*\(([a-z0-9]+)\)\*\*\s*[:\-]?\s*([\s\S]*)$/i) ||
                 line.match(/^\(([a-z0-9]+)\)\s*[:\-]?\s*([\s\S]*)$/i);
        if (pm && pm[2]) {
          return '<div class="qx-ncert-ans-line"><span class="qx-ncert-ans-badge">(' + esc(pm[1]) + ')</span><span class="qx-ncert-ans-line-text">' + fmtRich(pm[2]) + '</span></div>';
        }
        return '<div class="qx-ncert-ans-line qx-ncert-ans-line-plain">' + fmtRich(line) + '</div>';
      }).join("") + "</div>";
    }

    // Single-line multi-part answers like "(i) 2, 5 (ii) -1, 3" -> render one per line
    var parsed = splitSubparts(cleaned.replace(/\band\s+(?=\([a-z]+\))/gi, ", "));
    if (parsed && parsed.items.length >= 2 && !parsed.intro) {
      return '<div class="qx-ncert-ans-lines">' + parsed.items.map(function (it) {
        var txt = it.text.replace(/\band\s*$/i, "").replace(/[,;]+$/, "").trim();
        return '<div class="qx-ncert-ans-line"><span class="qx-ncert-ans-badge">(' + esc(it.label) + ')</span><span class="qx-ncert-ans-line-text">' + fmtRich(txt) + '</span></div>';
      }).join("") + "</div>";
    }

    return '<div class="qx-ncert-ans-val">' + fmtRich(cleaned) + "</div>";
  }

  function renderMarkdownTable(block) {
    var rows = block.split("\n").map(function (r) { return r.trim(); }).filter(Boolean);
    if (rows.length < 2) return null;
    if (!/^\|?[\s:-]+\|[\s|:-]+\|?$/.test(rows[1])) return null;
    function parseCells(row) {
      var trimmed = row.replace(/^\|/, "").replace(/\|$/, "");
      return trimmed.split("|").map(function (c) { return c.trim(); });
    }
    var headCells = parseCells(rows[0]);
    var bodyRows = rows.slice(2).map(parseCells);
    var html = '<div class="qx-ncert-table-wrap"><table class="qx-ncert-table"><thead><tr>' +
      headCells.map(function (c) { return "<th>" + fmtRich(c) + "</th>"; }).join("") +
      "</tr></thead><tbody>" +
      bodyRows.map(function (r) {
        return "<tr>" + r.map(function (c) { return "<td>" + fmtRich(c) + "</td>"; }).join("") + "</tr>";
      }).join("") +
      "</tbody></table></div>";
    return html;
  }

  function renderRichLines(text) {
    // Split out display equations $$...$$ so each gets its own horizontally scrollable block
    var segs = String(text || "").split(/(\$\$[\s\S]+?\$\$)/g);
    var out = "";
    for (var i = 0; i < segs.length; i++) {
      var seg = segs[i];
      if (!seg || !seg.trim()) continue;
      if (seg.slice(0, 2) === "$$" && seg.slice(-2) === "$$") {
        out += '<div class="qx-ncert-eq-block">' + esc(seg.trim()) + "</div>";
        continue;
      }
      var lines = seg.split("\n");
      var buf = [];
      for (var j = 0; j < lines.length; j++) {
        var ln = lines[j].trim();
        if (!ln) continue;
        if (/^(?:-|•)\s+/.test(ln)) {
          buf.push('<div class="qx-ncert-sol-bullet"><span class="qx-ncert-sol-bullet-dot"></span><span>' + fmtRich(ln.replace(/^(?:-|•)\s+/, "")) + "</span></div>");
        } else {
          buf.push('<div class="qx-ncert-sol-line">' + fmtRich(ln) + "</div>");
        }
      }
      if (buf.length) out += buf.join("");
    }
    return out;
  }

  function renderExplanationBlock(blk) {
    var tableHtml = renderMarkdownTable(blk);
    if (tableHtml) return tableHtml;

    // Detect sub-part block: **(i)** ... or (i) ... or **(a)** ...
    var partM = blk.match(/^\*\*\(([a-z0-9]+)\)\*\*\s*([\s\S]*)$/i) ||
                blk.match(/^\(([a-z0-9]+)\)\s+([\s\S]*)$/i);
    if (partM && partM[2] && partM[2].trim()) {
      return (
        '<div class="qx-ncert-sol-part">' +
          '<div class="qx-ncert-sol-part-head"><span class="qx-ncert-sol-part-badge">(' + esc(partM[1]) + ')</span></div>' +
          '<div class="qx-ncert-sol-part-body">' + renderRichLines(partM[2].trim()) + "</div>" +
        "</div>"
      );
    }

    return '<div class="qx-ncert-sol-block">' + renderRichLines(blk) + "</div>";
  }

  function formatSolutionHtml(q) {
    var rawSol = cleanText(q.solution || "");
    var rawBlocks = rawSol ? rawSol.split(/\n\s*\n+/).map(function (b) { return b.trim(); }).filter(Boolean) : [];

    var finalAnswerText = "";
    var extraBlocks = [];

    for (var i = 0; i < rawBlocks.length; i++) {
      var blk = rawBlocks[i];
      var ansM = blk.match(/^\*\*(Official Answer[^*]*?|Correct Options?|Correct Answers?|Answer|Key NCERT Answer[^*]*?|Final Answer[^*]*?)\s*:?\s*\*\*\s*:?\s*([\s\S]*)$/i);
      if (ansM && !finalAnswerText) {
        finalAnswerText = cleanText(ansM[2]);
        continue;
      }
      var methM = blk.match(/^\*\*((?:Quantrex|A\.K Sir|Key NCERT Approach)[^*]+)\*\*\s*:?\s*$/i);
      if (methM) continue;
      extraBlocks.push(blk);
    }

    // Prefer explicit answerText / answer
    if (!finalAnswerText) {
      if (q.answerText && cleanText(q.answerText)) finalAnswerText = cleanText(q.answerText);
      else if (Array.isArray(q.answer) && q.answer.length) finalAnswerText = "(" + q.answer.map(function (x) { return String(x).toUpperCase(); }).join(", ") + ")";
      else if (typeof q.answer === "string" && cleanText(q.answer)) finalAnswerText = cleanText(q.answer);
    }

    if (finalAnswerText && extraBlocks.length) {
      var normAns = function (x) { return String(x || "").replace(/\*+/g, "").replace(/\s+/g, " ").trim().toLowerCase(); };
      var normFinal = normAns(finalAnswerText);
      extraBlocks = extraBlocks.filter(function (p) {
        var np = normAns(p).replace(/^(?:correct answers?|answer|final answer)\s*:?\s*/, "");
        return np !== normFinal;
      });
    }

    var isGenericAns = /^(?:conceptual|proof|derivation|subjective)[^\n]*(?:follow the structured|step-by-step)/i.test(finalAnswerText);

    var html = '<div class="qx-ncert-sol">';

    // 1. Top Final Answer Banner (always clearly labeled "Answer")
    if (finalAnswerText && !isGenericAns) {
      html +=
        '<div class="qx-ncert-sol-answer">' +
          '<div class="qx-ncert-sol-answer-label">' +
            '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' +
            '<span>Answer</span>' +
          "</div>" +
          formatAnswerHtml(finalAnswerText) +
        "</div>";
    } else if (finalAnswerText && isGenericAns) {
      html +=
        '<div class="qx-ncert-sol-note">' +
          '<span class="qx-ncert-sol-note-dot"></span>' +
          '<span>' + fmtRich(finalAnswerText) + "</span>" +
        "</div>";
    }

    if (q.solutionFigure) {
      html += '<figure class="qx-ncert-fig qx-ncert-sol-fig" style="margin:10px 0 14px;padding:12px;background:#ffffff;border:1px solid rgba(148,163,184,0.32);border-radius:12px;text-align:center;"><img src="' + esc(q.solutionFigure) + '" alt="' + esc(q.solutionFigureCaption || "Solution Figure") + '" loading="lazy" decoding="async" style="max-width:100%;max-height:340px;height:auto;display:inline-block;border-radius:6px;">' + (q.solutionFigureCaption ? '<figcaption style="margin-top:6px;font-size:12px;font-weight:600;color:#475569;">' + esc(q.solutionFigureCaption) + "</figcaption>" : "") + "</figure>";
    }

    // 2. Explanation section
    if (extraBlocks.length) {
      html +=
        '<div class="qx-ncert-sol-head">' +
          '<span class="qx-ncert-sol-title">Explanation</span>' +
        "</div>" +
        '<div class="qx-ncert-sol-extra">' +
          extraBlocks.map(renderExplanationBlock).join("") +
        "</div>";
    } else if (!finalAnswerText) {
      html += '<div class="qx-ncert-sol-note"><span class="qx-ncert-sol-note-dot"></span><span>No official NCERT answer is provided for this question.</span></div>';
    }

    html += "</div>";
    return html;
  }

  var katexPromise = null;
  function ensureKatex() {
    if (window.katex && typeof window.katex.render === "function") return Promise.resolve(true);
    if (katexPromise) return katexPromise;
    katexPromise = new Promise(function (resolve) {
      var s = document.createElement("script");
      s.src = "assets/katex/katex.min.js?v=0.16.11";
      s.async = true;
      s.onload = function () { resolve(!!(window.katex && window.katex.render)); };
      s.onerror = function () {
        var fb = document.createElement("script");
        fb.src = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js";
        fb.async = true;
        fb.onload = function () { resolve(!!(window.katex && window.katex.render)); };
        fb.onerror = function () { resolve(false); };
        document.head.appendChild(fb);
      };
      document.head.appendChild(s);
    });
    return katexPromise;
  }

  function renderMath(root) {
    if (!root || !(window.katex && typeof window.katex.render === "function")) return;
    try {
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      var nodes = [];
      var n;
      while ((n = walker.nextNode())) {
        if (n.nodeValue && n.nodeValue.indexOf("$") !== -1) {
          var p = n.parentElement;
          if (p && p.closest && p.closest(".katex, code, pre")) continue;
          nodes.push(n);
        }
      }
      var re = /\$\$([\s\S]+?)\$\$|\$([^$]+)\$/g;
      nodes.forEach(function (tn) {
        var txt = tn.nodeValue;
        re.lastIndex = 0;
        if (!re.test(txt)) return;
        re.lastIndex = 0;
        var frag = document.createDocumentFragment();
        var last = 0;
        var m;
        while ((m = re.exec(txt)) !== null) {
          if (m.index > last) frag.appendChild(document.createTextNode(txt.slice(last, m.index)));
          var expr = m[1] != null ? m[1] : m[2];
          var isDisplay = m[1] != null;
          var span = document.createElement("span");
          if (isDisplay) span.className = "qx-ncert-katex-display";
          try {
            window.katex.render(expr.trim(), span, { throwOnError: false, strict: false, displayMode: isDisplay });
          } catch (_) {
            span.textContent = expr;
          }
          frag.appendChild(span);
          last = re.lastIndex;
        }
        if (last < txt.length) frag.appendChild(document.createTextNode(txt.slice(last)));
        if (tn.parentNode) tn.parentNode.replaceChild(frag, tn);
      });
    } catch (_) {}
  }

  async function loadCatalog() {
    if (catalogCache) return catalogCache;
    var r = await fetch(CATALOG_URL);
    if (!r.ok) throw new Error("Failed to load NCERT catalog");
    catalogCache = await r.json();
    return catalogCache;
  }

  async function loadChapterData(bookId, chapterId, section) {
    var key = bookId + "/" + chapterId + "__" + section;
    if (chapterCache[key]) return chapterCache[key];
    var url = "data/ncert/books/" + encodeURIComponent(bookId) + "/" + encodeURIComponent(chapterId) + "__" + section + ".json?v=qxncert12";
    var r = await fetch(url);
    if (!r.ok) return { count: 0, questions: [] };
    var data = await r.json();
    chapterCache[key] = data;
    return data;
  }

  function getBook(cat, id) {
    return (cat.books || []).find(function (b) { return b.id === id; }) || null;
  }

  function isRemovedChapter(ch) {
    return !!(ch && (ch.status === "removed" || ch.removedFromCurrentBook));
  }

  function visibleChapters(book) {
    var chapters = (book && book.chapters) || [];
    if (book && book.editionStatus === "previous") return chapters;
    return chapters.filter(function (c) { return !isRemovedChapter(c); });
  }

  function removedChapters(book) {
    if (!book || book.editionStatus === "previous") return [];
    return ((book && book.chapters) || []).filter(isRemovedChapter);
  }

  function bookTotals(book) {
    var ex = 0, eg = 0, tb = 0;
    visibleChapters(book).forEach(function (c) {
      ex += c.exemplarCount || 0;
      eg += c.examplesCount || 0;
      tb += c.exerciseCount || 0;
    });
    return { ex: ex, eg: eg, tb: tb, total: ex + eg + tb };
  }

  function filteredBooks(cat) {
    var list = cat.books || [];
    if (state.filter === "All") return list;
    var cm = state.filter.match(/^Class (\d+)$/);
    if (cm) return list.filter(function (b) { return b.classNum === parseInt(cm[1], 10); });
    return list.filter(function (b) { return b.subject === state.filter; });
  }

  function getFilteredQuestions(allQs) {
    return (allQs || []).filter(function (q) {
      if (q && q.removedFromCurrentBook) return false;
      if (state.subFilter !== "All" && q.type !== state.subFilter) return false;
      if (state.diffFilter !== "All" && (q.difficulty || "Medium") !== state.diffFilter) return false;
      return true;
    });
  }

  function getQKey(bookId, chId, section, qId) {
    return bookId + ":" + chId + ":" + section + ":" + qId;
  }

  function getStatusClass(qKey, isCurrent) {
    var cls = isCurrent ? " current" : "";
    var a = state.answers[qKey];
    if (a && a.checked) cls += a.correct ? " is-correct" : " is-wrong";
    else if (state.bookmarks[qKey]) cls += " is-bookmarked";
    else if (state.viewed[qKey]) cls += " is-viewed";
    return cls;
  }

  function renderShelfHtml(cat) {
    var filters = ["All", "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12", "Mathematics", "Science", "Physics", "Chemistry", "Biology"];
    var books = filteredBooks(cat);
    var pills = filters.map(function (f) {
      var label = f === "All" ? "All (" + cat.books.length + ")" : f;
      return '<button type="button" class="qx-ncert-pill' + (state.filter === f ? " active" : "") + '" data-ncert-filter="' + esc(f) + '">' + esc(label) + "</button>";
    }).join("");

    var cards = books.map(function (b) {
      var tot = bookTotals(b);
      var currentCount = visibleChapters(b).length;
      var badge;
      if (b.editionStatus === "previous") {
        badge = '<span class="qx-ncert-badge soon">Previous edition · kept for reference</span>';
      } else if (b.placeholder || b.ready === false) {
        badge = '<span class="qx-ncert-badge soon">Current book · content pending</span>';
      } else if (b.ready) {
        badge = '<span class="qx-ncert-badge live">● Live · ' + tot.total.toLocaleString() + " Qs</span>";
      } else {
        badge = '<span class="qx-ncert-badge soon">Next Batch · ' + currentCount + " Ch</span>";
      }
      return (
        '<button type="button" class="qx-ncert-card" data-ncert-book="' + esc(b.id) + '">' +
          '<div class="qx-ncert-stage">' +
            '<div class="qx-ncert-book3d">' +
              '<span class="qx-ncert-spine"></span>' +
              '<img class="qx-ncert-cover-img" src="' + esc(b.cover) + '" alt="' + esc(b.title) + ' Official NCERT Cover" loading="' + (books.indexOf(b) < 4 ? 'eager' : 'lazy') + '" decoding="async">' +
            "</div>" +
          "</div>" +
            '<div class="qx-ncert-card-meta">' +
            '<h3 class="qx-ncert-card-title">' + esc(b.title) + "</h3>" +
            '<div class="qx-ncert-card-sub"><span>Class ' + b.classNum + "</span><span>·</span><span>" + currentCount + " Chapters</span></div>" +
            badge +
          "</div>" +
        "</button>"
      );
    }).join("");

    return (
      '<div class="qx-ncert-wrap">' +
        '<div class="qx-ncert-hero">' +
          '<div>' +
            '<div class="qx-ncert-hero-title" role="heading" aria-level="1" style="color:#ffffff!important">NCERT Textbooks &amp; Exemplar Hub</div>' +
            '<p class="qx-ncert-hero-sub">Official NCERT Books (Class 7–12, Reprint 2026-27) · Examples, Exemplar &amp; Exercises · Open Access</p>' +
          "</div>" +
          '<div class="qx-ncert-hero-stats">' +
            '<span class="qx-ncert-stat-pill">' + (cat.books ? cat.books.length : 20) + ' Authentic Books</span>' +
            '<span class="qx-ncert-stat-pill">' + (cat.books || []).reduce(function (n, b) { return n + visibleChapters(b).length; }, 0) + " Chapters</span>" +
            '<span class="qx-ncert-stat-pill">' + cat.totalQuestions.toLocaleString() + " Live Qs</span>" +
          "</div>" +
        "</div>" +
        '<div class="qx-ncert-filters">' + pills + "</div>" +
        '<div class="qx-ncert-grid">' + cards + "</div>" +
      "</div>"
    );
  }

  function chapterCardHtml(c, book) {
    var previousBook = book && book.editionStatus === "previous";
    var tags;
    if (c.placeholder || c.ready === false) {
      tags = '<span class="qx-ncert-tag">Content pending</span>';
    } else if (previousBook) {
      tags = '<span class="qx-ncert-tag">Previous edition</span>' +
        (c.examplesCount ? '<span class="qx-ncert-tag ex">Examples · ' + c.examplesCount + " Qs</span>" : "") +
        (c.exerciseCount ? '<span class="qx-ncert-tag tb">Exercise · ' + c.exerciseCount + " Qs</span>" : "");
    } else if (isRemovedChapter(c)) {
      tags = '<span class="qx-ncert-tag">Removed from current textbook</span>' +
        (c.exemplarCount ? '<span class="qx-ncert-tag ex">Exemplar · ' + c.exemplarCount + " Qs</span>" : "") +
        (c.exerciseCount ? '<span class="qx-ncert-tag tb">Exercise · ' + c.exerciseCount + " Qs</span>" : "");
    } else {
      tags = (c.exemplarCount ? '<span class="qx-ncert-tag ex">Exemplar · ' + c.exemplarCount + " Qs</span>" : "") +
        (c.examplesCount ? '<span class="qx-ncert-tag ex">Examples · ' + c.examplesCount + " Qs</span>" : "") +
        '<span class="qx-ncert-tag tb">Exercise · ' + (c.exerciseCount || 0) + " Qs</span>";
      if (c.missingItems) tags += '<span class="qx-ncert-tag">Some items pending</span>';
    }
    var numLabel = (!previousBook && isRemovedChapter(c) && c.legacyNum) ? ("Old " + c.legacyNum) : c.num;
    return (
      '<button type="button" class="qx-ncert-ch-card' + (!previousBook && isRemovedChapter(c) ? " is-removed" : "") + '" data-ncert-ch="' + esc(c.id) + '">' +
        '<span class="qx-ncert-ch-num">' + esc(numLabel) + "</span>" +
        '<div class="qx-ncert-ch-body">' +
          '<div class="qx-ncert-ch-title">' + esc(c.title) + "</div>" +
          '<div class="qx-ncert-ch-tags">' + tags + "</div>" +
        "</div>" +
      "</button>"
    );
  }

  function renderBookHtml(cat, book) {
    var tot = bookTotals(book);
    var current = visibleChapters(book);
    var removed = removedChapters(book);
    var units = ["All"].concat(book.units || []);
    var unitPills = units.map(function (u) {
      return '<button type="button" class="qx-ncert-pill' + (state.unit === u ? " active" : "") + '" data-ncert-unit="' + esc(u) + '">' + esc(u === "All" ? "All Units (" + current.length + ")" : u) + "</button>";
    }).join("");

    var chs = state.unit === "All"
      ? current
      : current.filter(function (c) { return c.unit === state.unit; });

    var chCards = chs.map(function (c) { return chapterCardHtml(c, book); }).join("");
    var removedHtml = "";
    if (removed.length) {
      removedHtml = '<div class="qx-ncert-removed-block"><h3>Removed from the current textbook</h3><p>These chapters stay available for reference. Their data was not deleted.</p><div class="qx-ncert-ch-list">' +
        removed.map(function (c) { return chapterCardHtml(c, book); }).join("") + "</div></div>";
    }
    var banner = "";
    if (book.editionStatus === "previous") {
      banner = '<div class="qx-ncert-banner">This is the previous Class 8 edition. The current Reprint 2026-27 book is listed separately on the shelf.</div>';
    } else if (book.placeholder) {
      banner = '<div class="qx-ncert-banner">Current official chapters are listed. Question content is pending and was not copied from NCERT PDFs.</div>';
    }

    return (
      '<div class="qx-ncert-wrap">' +
        '<div class="qx-ncert-topbar">' +
          '<button type="button" class="qx-ncert-back" data-ncert-back="shelf">← All ' + ((cat.books && cat.books.length) || 20) + ' NCERT Books</button>' +
        "</div>" +
        banner +
        '<div class="qx-ncert-book-header">' +
          '<div class="qx-ncert-book-mini">' +
            '<div class="qx-ncert-book3d"><span class="qx-ncert-spine"></span><img class="qx-ncert-cover-img" src="' + esc(book.cover) + '" alt="' + esc(book.title) + '"></div>' +
          "</div>" +
          '<div class="qx-ncert-book-info">' +
            "<h2>" + esc(book.title) + "</h2>" +
            "<p>Class " + book.classNum + " · " + esc(book.subject) + " · " + current.length + " Chapters" + (book.ready ? " · " + (tot.eg ? tot.eg + " Examples + " : "") + (tot.ex ? tot.ex + " Exemplar + " : "") + tot.tb + " Exercise Qs" : " · Content pending") + "</p>" +
          "</div>" +
        "</div>" +
        '<div class="qx-ncert-filters">' + unitPills + "</div>" +
        '<div class="qx-ncert-ch-list">' + chCards + "</div>" +
        removedHtml +
      "</div>"
    );
  }

  function renderPracticeHtml(book, ch, data) {
    var usesExamples = (book.classNum && book.classNum <= 10) || (ch.examplesCount > 0);
    var allQs = (data && data.questions) || [];
    var qs = getFilteredQuestions(allQs);

    if (state.qIndex >= qs.length) state.qIndex = 0;
    if (state.qIndex < 0) state.qIndex = 0;
    var q = qs[state.qIndex];

    // Mark current question viewed
    if (q) {
      state.viewed[getQKey(book.id, ch.id, state.section, q.id)] = true;
    }

    // Count solved/viewed progress across allQs
    var solvedCount = 0;
    for (var si = 0; si < allQs.length; si++) {
      var sk = getQKey(book.id, ch.id, state.section, allQs[si].id);
      if ((state.answers[sk] && state.answers[sk].checked) || state.viewed[sk]) solvedCount++;
    }
    var progPct = allQs.length ? Math.round((solvedCount / allQs.length) * 100) : 0;

    // v3: ULTRA-CLEAN 2-row practice header
    // Row 1: back link "← Ch N · Title" (left) + compact Exemplar | Exercise segmented pill (right)
    var headerHtml =
      '<div class="qx-ncert-p-top qx-ncert-v3-top">' +
        '<button type="button" class="qx-ncert-back-sm qx-ncert-ch-back" data-ncert-back="book" title="Back to ' + esc(book.shortTitle) + '" aria-label="Back to ' + esc(book.shortTitle) + ', chapters">' +
          '<span class="qx-ncert-ch-back-arrow" aria-hidden="true">←</span>' +
          '<span class="qx-ncert-ch-back-txt">Ch ' + ch.num + " · " + esc(ch.title) + "</span>" +
        "</button>" +
        '<div class="qx-ncert-seg qx-ncert-seg-inline" role="tablist" aria-label="NCERT Section">' +
          (usesExamples
            ? '<button type="button" role="tab" aria-selected="' + (state.section === "examples") + '" class="qx-ncert-seg-btn' + (state.section === "examples" ? " active" : "") + '" data-ncert-sec="examples"><span>Examples</span></button>'
            : '<button type="button" role="tab" aria-selected="' + (state.section === "exemplar") + '" class="qx-ncert-seg-btn' + (state.section === "exemplar" ? " active" : "") + '" data-ncert-sec="exemplar"><span>Exemplar</span></button>') +
          '<button type="button" role="tab" aria-selected="' + (state.section === "exercise") + '" class="qx-ncert-seg-btn' + (state.section === "exercise" ? " active" : "") + '" data-ncert-sec="exercise"><span>Exercise</span></button>' +
        "</div>" +
      "</div>";

    var statusBanner = "";
    if (ch.placeholder || ch.ready === false) {
      statusBanner = '<div class="qx-ncert-banner">Content pending. This current official chapter is listed, but question records are not on the site yet.</div>';
    } else if (book && book.editionStatus === "previous") {
      statusBanner = '<div class="qx-ncert-banner">Previous edition chapter. The current Reprint 2026-27 book is listed separately on the shelf.</div>';
    } else if (isRemovedChapter(ch)) {
      statusBanner = '<div class="qx-ncert-banner">Removed from the current textbook. The stored questions are kept for reference.</div>';
    } else if (state.section === "exemplar" && ch.legacyNum && Number(ch.legacyNum) !== Number(ch.num)) {
      statusBanner = '<div class="qx-ncert-banner">Exemplar labels keep the official Exemplar chapter numbers. Textbook exercises use the current Reprint 2026-27 numbering.</div>';
    } else if (ch.missingItems) {
      statusBanner = '<div class="qx-ncert-banner">Some official items are still missing: ' + esc(ch.missingItems) + "</div>";
    }

    if (!ch.ready) {
      return (
        '<div class="qx-ncert-wrap qx-ncert-practice-wrap">' + headerHtml + statusBanner +
          '<div class="qx-ncert-soon-box">' +
            '<h3 style="margin:0 0 8px;">' + esc(ch.title) + "</h3>" +
            '<p style="margin:0;opacity:.8;">Question content for this current chapter is pending.</p>' +
          "</div>" +
        "</div>"
      );
    }

    // Difficulty + Exemplar type filters (rendered INSIDE the Palette & Filter drawer)
    var diffCounts = { All: allQs.length, Easy: 0, Medium: 0, Hard: 0 };
    var typeCounts = { single: 0, multi: 0, subjective: 0 };
    allQs.forEach(function (item) {
      var d = item.difficulty || "Medium";
      if (diffCounts[d] != null) diffCounts[d]++;
      if (typeCounts[item.type] != null) typeCounts[item.type]++;
    });
    var filterActive = state.diffFilter !== "All" || (state.section === "exemplar" && state.subFilter !== "All");

    var chipsHtml = '<div class="qx-ncert-chips-row qx-ncert-drawer-filters">';
    ["All", "Easy", "Medium", "Hard"].forEach(function (df) {
      if (df !== "All" && diffCounts[df] === 0) return;
      var cls = "qx-ncert-chip" + (state.diffFilter === df ? " active" : "") + (df !== "All" ? " diff-" + df.toLowerCase() : "");
      chipsHtml += '<button type="button" class="' + cls + '" data-ncert-diff="' + df + '">' + df + (df !== "All" ? " <span>" + diffCounts[df] + "</span>" : "") + "</button>";
    });
    if (state.section === "exemplar") {
      var activeTypes = [["single", "MCQ I"], ["multi", "MCQ II"], ["subjective", "Subj"]].filter(function (p) { return typeCounts[p[0]] > 0; });
      if (activeTypes.length > 1) {
        chipsHtml += '<span class="qx-ncert-chip-sep" aria-hidden="true"></span>';
        chipsHtml += '<button type="button" class="qx-ncert-chip' + (state.subFilter === "All" ? " active" : "") + '" data-ncert-sub="All">All Types</button>';
        activeTypes.forEach(function (p) {
          chipsHtml += '<button type="button" class="qx-ncert-chip' + (state.subFilter === p[0] ? " active" : "") + '" data-ncert-sub="' + p[0] + '">' + p[1] + " <span>" + typeCounts[p[0]] + "</span></button>";
        });
      }
    }
    chipsHtml += "</div>";

    // Row 2: scrollable question-number pills + pinned ⊞ Palette & Filter button
    var stripHtml =
      '<div class="qx-ncert-jump-row">' +
        '<div class="qx-ncert-qstrip" id="qxNcertStrip" role="navigation" aria-label="Quick question jump">' +
          qs.map(function (item, idx) {
            var ik = getQKey(book.id, ch.id, state.section, item.id);
            var cls = "qx-ncert-qpill" + getStatusClass(ik, idx === state.qIndex);
            return '<button type="button" class="' + cls + '" data-ncert-jump="' + idx + '"' + (idx === state.qIndex ? ' aria-current="true"' : "") + ">" + esc(item.num) + "</button>";
          }).join("") +
        "</div>" +
        soundToggleHtml() +
        '<button type="button" class="qx-ncert-grid-btn' + (filterActive ? " has-filter" : "") + '" data-ncert-toggle-palette="1" aria-expanded="' + (state.paletteOpen ? "true" : "false") + '" aria-label="Question palette and filters" title="Palette &amp; Filters · Solved ' + solvedCount + "/" + allQs.length + '">' +
          '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/></svg>' +
          (filterActive ? '<span class="qx-ncert-grid-dot" aria-hidden="true"></span>' : "") +
        "</button>" +
      "</div>";

    // Palette & Filter drawer (progress + filters live here, keeping the main screen clean)
    var drawerHtml = "";
    if (state.paletteOpen) {
      drawerHtml =
        '<div class="qx-ncert-drawer-backdrop" data-ncert-close-palette="1">' +
          '<div class="qx-ncert-drawer" role="dialog" aria-modal="true" aria-label="Question Palette and Filters">' +
            '<div class="qx-ncert-drawer-head">' +
              '<div>' +
                '<div class="qx-ncert-drawer-title">Question Palette</div>' +
                '<div class="qx-ncert-drawer-sub">' + qs.length + " Questions · " + esc(state.section === "exemplar" ? "NCERT Exemplar" : (state.section === "examples" ? "NCERT Solved Examples" : "NCERT Exercise")) + "</div>" +
              "</div>" +
              '<button type="button" class="qx-ncert-drawer-close" data-ncert-close-palette="1" aria-label="Close palette">✕</button>' +
            "</div>" +
            '<div class="qx-ncert-drawer-prog">' +
              '<div class="qx-ncert-prog" title="Progress in this section">' +
                '<span class="qx-ncert-prog-txt">Solved ' + solvedCount + "/" + allQs.length + "</span>" +
                '<span class="qx-ncert-prog-track"><span class="qx-ncert-prog-fill" style="width:' + progPct + '%"></span></span>' +
              "</div>" +
            "</div>" +
            chipsHtml +
            '<div class="qx-ncert-drawer-legend">' +
              '<span><i class="lg-dot current"></i>Current</span>' +
              '<span><i class="lg-dot correct"></i>Correct</span>' +
              '<span><i class="lg-dot wrong"></i>Wrong</span>' +
              '<span><i class="lg-dot viewed"></i>Viewed</span>' +
              '<span><i class="lg-dot bookmarked"></i>Saved</span>' +
            "</div>" +
            '<div class="qx-ncert-drawer-grid">' +
              qs.map(function (item, idx) {
                var ik = getQKey(book.id, ch.id, state.section, item.id);
                var cls = "qx-ncert-dcell" + getStatusClass(ik, idx === state.qIndex);
                return '<button type="button" class="' + cls + '" data-ncert-jump="' + idx + '">' + esc(item.num) + "</button>";
              }).join("") +
            "</div>" +
          "</div>" +
        "</div>";
    }

    if (!q) {
      return (
        '<div class="qx-ncert-wrap qx-ncert-practice-wrap">' +
          headerHtml +
          statusBanner +
          stripHtml +
          '<div class="qx-ncert-soon-box"><p style="margin:0 0 10px;">No questions match this filter.</p><button type="button" class="qx-ncert-btn primary" data-ncert-reset-filters="1">Reset Filters</button></div>' +
          drawerHtml +
        "</div>"
      );
    }

    // 5. Question Card
    var qKey = getQKey(book.id, ch.id, state.section, q.id);
    var ansRec = state.answers[qKey];
    var isBookmarked = !!state.bookmarks[qKey];
    var correctList = Array.isArray(q.answer) ? q.answer : [];

    var optsHtml = "";
    if (q.options && q.options.length) {
      optsHtml = '<div class="qx-ncert-opts">' + q.options.map(function (o) {
        var cls = "qx-ncert-opt";
        if (ansRec && ansRec.checked) {
          if (correctList.indexOf(o.key) !== -1) cls += " correct";
          else if (ansRec.selected.indexOf(o.key) !== -1) cls += " wrong";
        } else if (state.multiSel[qKey] && state.multiSel[qKey].indexOf(o.key) !== -1) {
          cls += " selected";
        }
        return '<button type="button" class="' + cls + '" data-ncert-opt="' + esc(o.key) + '">' +
          '<span class="qx-ncert-opt-key">' + esc(o.key) + "</span>" +
          '<span class="qx-ncert-opt-txt">' + fmtRich(o.text) + "</span>" +
        "</button>";
      }).join("") + "</div>";
    }

    var inlineActionsHtml = '<div class="qx-ncert-actions">';
    if (q.type === "multi" && !(ansRec && ansRec.checked)) {
      inlineActionsHtml += '<button type="button" class="qx-ncert-btn primary" data-ncert-check-multi="1">Check Selected Options</button>';
    }
    inlineActionsHtml += '<button type="button" class="qx-ncert-btn' + (state.showSol ? " is-open" : " primary") + '" data-ncert-toggle-sol="1">' +
      (state.showSol ? "Hide Solution" : "View Solution") + "</button>";
    inlineActionsHtml += "</div>";

    var solHtml = state.showSol ? formatSolutionHtml(q) : "";

    // 6. Sticky Bottom Action Bar (mobile sticky with Jovi right-corner clearance, clean card on desktop)
    var stickyBarHtml =
      '<div class="qx-ncert-sticky-bar" role="region" aria-label="Question navigation">' +
        '<button type="button" class="qx-ncert-sbtn" data-ncert-prev="1"' + (state.qIndex <= 0 ? " disabled" : "") + ">← Prev</button>" +
        '<button type="button" class="qx-ncert-sbtn sol' + (state.showSol ? " is-open" : "") + '" data-ncert-toggle-sol="1">' +
          (state.showSol ? "Hide Solution" : "Show Solution") +
        "</button>" +
        '<button type="button" class="qx-ncert-sbtn primary" data-ncert-next="1"' + (state.qIndex >= qs.length - 1 ? " disabled" : "") + ">Next →</button>" +
      "</div>";

    return (
      '<div class="qx-ncert-wrap qx-ncert-practice-wrap">' +
        headerHtml +
        statusBanner +
        stripHtml +
        '<div class="qx-ncert-qcard">' +
          '<div class="qx-ncert-qmeta">' +
            '<div class="qx-ncert-qmeta-left">' +
              '<span class="qx-ncert-qnum">Q ' + esc(q.num) + "</span>" +
              '<span class="qx-ncert-tag">' + esc(q.tag || (q.type === "single" ? "MCQ I" : q.type === "multi" ? "MCQ II" : "Subjective")) + "</span>" +
              '<span class="qx-ncert-diff ' + esc(q.difficulty || "Medium") + '">' + esc(q.difficulty || "Medium") + "</span>" +
            "</div>" +
            '<button type="button" class="qx-ncert-bm-btn' + (isBookmarked ? " active" : "") + '" data-ncert-bookmark="1" title="' + (isBookmarked ? "Remove bookmark" : "Bookmark question") + '" aria-label="Bookmark question">' +
              '<svg width="16" height="16" viewBox="0 0 24 24" fill="' + (isBookmarked ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>' +
            "</button>" +
          "</div>" +
          '<div class="qx-ncert-qstem">' + formatQuestionHtml(q.question) + "</div>" +
          (q.figure ? '<figure class="qx-ncert-fig" style="margin:14px 0;padding:12px;background:#ffffff;border:1px solid rgba(148,163,184,0.32);border-radius:12px;text-align:center;"><img src="' + esc(q.figure) + '" alt="' + esc(q.figureCaption || "NCERT Figure") + '" loading="lazy" decoding="async" style="max-width:100%;max-height:360px;height:auto;display:inline-block;border-radius:6px;">' + (q.figureCaption ? '<figcaption style="margin-top:6px;font-size:12px;font-weight:600;color:#475569;">' + esc(q.figureCaption) + "</figcaption>" : "") + "</figure>" : "") +
          optsHtml +
          inlineActionsHtml +
          solHtml +
        "</div>" +
        stickyBarHtml +
        drawerHtml +
      "</div>"
    );
  }

  function centerActivePill() {
    try {
      var strip = document.getElementById("qxNcertStrip");
      if (!strip) return;
      var active = strip.querySelector(".qx-ncert-qpill.current");
      if (!active) return;
      var targetLeft = active.offsetLeft - (strip.clientWidth / 2) + (active.offsetWidth / 2);
      strip.scrollLeft = Math.max(0, targetLeft);
    } catch (_) {}
  }

  function syncBodyClass() {
    try {
      var isNcertPractice = state.view === "practice" && !!document.querySelector(".qx-ncert-practice-wrap");
      document.body.classList.toggle("qx-ncert-practice-open", isNcertPractice);
    } catch (_) {}
  }

  async function renderIntoMain() {
    var main = document.getElementById("app-main");
    if (!main) return;
    try {
      var cat = await loadCatalog();
      var html = "";
      if (state.view === "shelf") {
        html = renderShelfHtml(cat);
      } else if (state.view === "book") {
        var b = getBook(cat, state.bookId) || cat.books[0];
        state.bookId = b.id;
        html = renderBookHtml(cat, b);
      } else {
        var bk = getBook(cat, state.bookId) || cat.books[0];
        var ch = bk.chapters.find(function (c) { return c.id === state.chapterId; }) || bk.chapters[0];
        state.bookId = bk.id;
        state.chapterId = ch.id;
        if ((bk.classNum && bk.classNum <= 10) || (ch.examplesCount > 0)) {
          if (state.section === "exemplar") state.section = (ch.examplesCount > 0) ? "examples" : "exercise";
        } else if (state.section === "examples") {
          state.section = (ch.exemplarCount > 0) ? "exemplar" : "exercise";
        }
        var data = ch.ready ? await loadChapterData(bk.id, ch.id, state.section) : { count: 0, questions: [] };
        html = renderPracticeHtml(bk, ch, data);
      }
      main.innerHTML = html;
      bindEvents(main);
      syncBodyClass();
      centerActivePill();
      if (state.view !== "shelf" && !(state.view === "hub")) ensureKatex().then(function () { renderMath(main); });
    } catch (err) {
      document.body.classList.remove("qx-ncert-practice-open");
      main.innerHTML = '<div class="qx-ncert-wrap"><div class="qx-ncert-soon-box"><h3>Unable to load NCERT catalog</h3><p>' + esc(err && err.message) + "</p></div></div>";
    }
  }

  function bindEvents(root) {
    if (root.__qxNcertBound) return;
    root.__qxNcertBound = true;
    root.addEventListener("click", async function (e) {
      // Close palette if clicking backdrop directly
      if (e.target && e.target.classList && e.target.classList.contains("qx-ncert-drawer-backdrop")) {
        state.paletteOpen = false;
        renderIntoMain();
        return;
      }

      var sel = [
        "[data-ncert-filter]", "[data-ncert-book]", "[data-ncert-back]", "[data-ncert-unit]",
        "[data-ncert-ch]", "[data-ncert-sec]", "[data-ncert-sub]", "[data-ncert-diff]",
        "[data-ncert-reset-filters]", "[data-ncert-toggle-palette]", "[data-ncert-close-palette]",
        "[data-ncert-opt]", "[data-ncert-check-multi]", "[data-ncert-toggle-sol]",
        "[data-ncert-jump]", "[data-ncert-prev]", "[data-ncert-next]", "[data-ncert-bookmark]",
        "[data-ncert-sound]"
      ].join(",");
      var t = e.target && e.target.closest ? e.target.closest(sel) : null;
      if (!t) return;
      e.preventDefault();

      if (t.hasAttribute("data-ncert-sound")) {
        var nextOn = !soundEnabled();
        setSoundEnabled(nextOn);
        if (nextOn) playNcertSound("click");
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-filter")) {
        state.filter = t.getAttribute("data-ncert-filter");
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-book")) {
        state.bookId = t.getAttribute("data-ncert-book");
        state.unit = "All";
        state.view = "book";
        state.paletteOpen = false;
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-back")) {
        state.view = t.getAttribute("data-ncert-back");
        state.showSol = false;
        state.paletteOpen = false;
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-unit")) {
        state.unit = t.getAttribute("data-ncert-unit");
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-ch")) {
        state.chapterId = t.getAttribute("data-ncert-ch");
        var _bkObj = getBook(catalogCache || { books: [] }, state.bookId);
        var _chObj = _bkObj ? (_bkObj.chapters || []).find(function (c) { return c.id === state.chapterId; }) : null;
        state.section = (_chObj && _chObj.exemplarCount > 0) ? "exemplar" : ((_chObj && _chObj.examplesCount > 0) ? "examples" : "exercise");
        state.subFilter = "All";
        state.diffFilter = "All";
        state.qIndex = 0;
        state.showSol = false;
        state.paletteOpen = false;
        state.view = "practice";
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-sec")) {
        state.section = t.getAttribute("data-ncert-sec");
        state.subFilter = "All";
        state.diffFilter = "All";
        state.qIndex = 0;
        state.showSol = false;
        state.paletteOpen = false;
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-sub")) {
        state.subFilter = t.getAttribute("data-ncert-sub");
        state.qIndex = 0;
        state.showSol = false;
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-diff")) {
        state.diffFilter = t.getAttribute("data-ncert-diff");
        state.qIndex = 0;
        state.showSol = false;
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-reset-filters")) {
        state.subFilter = "All";
        state.diffFilter = "All";
        state.qIndex = 0;
        state.showSol = false;
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-toggle-palette")) {
        state.paletteOpen = !state.paletteOpen;
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-close-palette")) {
        state.paletteOpen = false;
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-jump")) {
        state.qIndex = parseInt(t.getAttribute("data-ncert-jump"), 10) || 0;
        state.showSol = false;
        state.paletteOpen = false;
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-prev")) {
        if (state.qIndex > 0) { state.qIndex--; state.showSol = false; renderIntoMain(); }
        return;
      }
      if (t.hasAttribute("data-ncert-next")) {
        state.qIndex++;
        state.showSol = false;
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-toggle-sol")) {
        state.showSol = !state.showSol;
        renderIntoMain();
        return;
      }

      var cat = await loadCatalog();
      var bk = getBook(cat, state.bookId);
      if (!bk) return;
      var ch = bk.chapters.find(function (c) { return c.id === state.chapterId; });
      if (!ch || !ch.ready) return;
      var data = await loadChapterData(bk.id, ch.id, state.section);
      var qs = getFilteredQuestions(data.questions);
      var q = qs[state.qIndex];
      if (!q) return;
      var qKey = getQKey(bk.id, ch.id, state.section, q.id);

      if (t.hasAttribute("data-ncert-bookmark")) {
        if (state.bookmarks[qKey]) delete state.bookmarks[qKey];
        else state.bookmarks[qKey] = true;
        renderIntoMain();
        return;
      }
      if (t.hasAttribute("data-ncert-opt")) {
        var optKey = t.getAttribute("data-ncert-opt");
        if (q.type === "single") {
          var corr = Array.isArray(q.answer) ? q.answer : [];
          var isRight = corr.indexOf(optKey) !== -1;
          playNcertSound(isRight ? "correct" : "wrong");
          state.answers[qKey] = { selected: [optKey], checked: true, correct: isRight };
          state.showSol = true;
          renderIntoMain();
        } else if (q.type === "multi") {
          if (!(state.answers[qKey] && state.answers[qKey].checked)) playNcertSound("click");
          var cur = state.multiSel[qKey] ? state.multiSel[qKey].slice() : [];
          var idx = cur.indexOf(optKey);
          if (idx >= 0) cur.splice(idx, 1); else cur.push(optKey);
          state.multiSel[qKey] = cur;
          renderIntoMain();
        }
        return;
      }
      if (t.hasAttribute("data-ncert-check-multi")) {
        var selArr = (state.multiSel[qKey] || []).slice().sort();
        var exp = (Array.isArray(q.answer) ? q.answer : []).slice().sort();
        var multiOk = JSON.stringify(selArr) === JSON.stringify(exp);
        playNcertSound(multiOk ? "correct" : "wrong");
        state.answers[qKey] = { selected: selArr, checked: true, correct: multiOk };
        state.showSol = true;
        renderIntoMain();
      }
    });
  }

  // Close palette on Escape key
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && state.paletteOpen) {
      state.paletteOpen = false;
      renderIntoMain();
    }
  });

  // Clean up practice body class if user navigates to another view
  document.addEventListener("click", function (e) {
    var otherNav = e.target && e.target.closest ? e.target.closest("[data-view]:not([data-view='ncert-textbook'])") : null;
    if (otherNav) {
      document.body.classList.remove("qx-ncert-practice-open");
    }
  }, true);

  function openNcert(payload) {
    if (payload && payload.bookId) {
      state.bookId = payload.bookId;
      state.view = payload.chapterId ? "practice" : "book";
      if (payload.chapterId) state.chapterId = payload.chapterId;
      if (payload.section) state.section = payload.section;
      if (typeof payload.qIndex === "number") state.qIndex = payload.qIndex;
    } else {
      state.view = "shelf";
    }
    state.showSol = !!(payload && payload.showSol);
    state.paletteOpen = false;
    state.subFilter = "All";
    state.diffFilter = "All";
    try {
      document.querySelectorAll(".nav-item.active").forEach(function (el) { el.classList.remove("active"); });
      var nav = document.querySelector('.nav-item[data-view="ncert-textbook"]');
      if (nav) nav.classList.add("active");
    } catch (_) {}
    renderIntoMain();
  }

  window.QxNcert = { open: openNcert, render: renderIntoMain, state: state };
  // Original NCERT tab (window.viewNcert in marks-features.js: Line Scan / Textbook Plus / Figure Lab)
  // is intentionally NOT overridden. The 13-book shelf lives on its own "ncert-textbook" route.
  window.viewNcertTextbook = async function (payload) {
    setTimeout(function () { openNcert(payload); }, 0);
    return '<div class="qx-ncert-wrap"><div class="qx-ncert-soon-box"><p>Loading NCERT Textbook…</p></div></div>';
  };

  document.addEventListener("click", function (e) {
    var nav = e.target && e.target.closest ? e.target.closest('[data-view="ncert-textbook"]') : null;
    if (!nav) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    var sb = document.getElementById("sidebar");
    if (sb) sb.classList.remove("open");
    var ov = document.getElementById("sidebarOverlay");
    if (ov) ov.classList.remove("show", "open");
    openNcert();
  }, true);

  if (/^#ncert-textbook/i.test(location.hash) || /^#ncert-textbook/i.test(window.__QX_INIT_HASH || "") || /[?&]view=ncert-textbook(?:&|$)/i.test(location.search)) {
    window.addEventListener("load", function () { setTimeout(function () { openNcert(); }, 250); });
  }

  (function inject3dHardcover() {
    try {
      if (document.getElementById('qxNcert3dCss')) return;
      var st = document.createElement('style');
      st.id = 'qxNcert3dCss';
      st.textContent = "/* qxncert6 \u00b7 3D hardcover presentation (mobile-light) */\n.qx-ncert-stage{padding:10px 16px 16px 8px!important;overflow:visible!important;background:radial-gradient(ellipse at 50% 96%,rgba(15,23,42,.22) 0%,rgba(15,23,42,0) 66%)!important}\n[data-theme=\"dark\"] .qx-ncert-stage{background:radial-gradient(ellipse at 50% 96%,rgba(0,0,0,.6) 0%,rgba(0,0,0,0) 68%)!important}\n.qx-ncert-card{content-visibility:auto;contain-intrinsic-size:auto 330px}\n.qx-ncert-book3d{transform:perspective(900px) rotateY(-10deg) rotateX(2deg)!important;border-radius:3px 7px 7px 3px!important;transition:transform .3s cubic-bezier(.22,1,.36,1)!important;box-shadow:3px 0 0 #fdfbf5,5px 0 0 #d9d2c2,7px 0 0 #f6f2e8,9px 0 0 #cfc7b6,-8px 14px 22px rgba(15,23,42,.28)!important;overflow:visible!important}\n@media (hover:hover){.qx-ncert-card:hover .qx-ncert-book3d{transform:perspective(900px) rotateY(-2deg) translateY(-6px)!important}}\n[data-theme=\"dark\"] .qx-ncert-book3d{box-shadow:3px 0 0 #e4dfd3,5px 0 0 #a9a294,7px 0 0 #d3cdbf,9px 0 0 #8f887a,-8px 14px 24px rgba(0,0,0,.6)!important}\n.qx-ncert-book3d::after{content:none!important}\n.qx-ncert-book3d::before{background:linear-gradient(118deg,rgba(255,255,255,.22) 0%,rgba(255,255,255,.07) 24%,rgba(255,255,255,0) 40%,rgba(255,255,255,0) 74%,rgba(255,255,255,.06) 100%)!important;border-radius:3px 7px 7px 3px!important}\n.qx-ncert-spine{width:13%!important;max-width:18px!important;z-index:4!important;background:linear-gradient(90deg,rgba(0,0,0,.44) 0%,rgba(255,255,255,.28) 18%,rgba(255,255,255,.06) 42%,rgba(0,0,0,.32) 62%,rgba(0,0,0,.10) 76%,rgba(255,255,255,.12) 88%,rgba(255,255,255,0) 100%)!important}\n.qx-ncert-cover-img{border-radius:3px 7px 7px 3px!important;position:relative;z-index:1}\n.qx-ncert-book-mini .qx-ncert-book3d{transform:perspective(700px) rotateY(-12deg)!important}\n@media (max-width:600px){.qx-ncert-book3d{transform:perspective(900px) rotateY(-6deg) rotateX(1.5deg)!important}.qx-ncert-stage{padding:8px 12px 14px 6px!important}.qx-ncert-card{contain-intrinsic-size:auto 300px}}";
      (document.head || document.documentElement).appendChild(st);
    } catch (e) {}
  })();
})();
