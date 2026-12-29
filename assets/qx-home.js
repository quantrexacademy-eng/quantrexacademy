/* Landing page only. Does not change books, tests, archives, or app behaviour. */
(function () {
  "use strict";

  var SUBJECT_COVER = {
    Physics: "#1d3f73",
    Chemistry: "#1d5a45",
    Mathematics: "#3d2a1d",
    Biology: "#245c38",
    PCM: "#12325c",
    PCB: "#1a4d62",
    "English + LR": "#3d3a55",
    "Class 10": "#5a3d1d",
    "Class 9": "#4a3b22"
  };

  function coverColor(subject) {
    return SUBJECT_COVER[subject] || "#12325c";
  }

  function coverTitle(title) {
    var t = String(title || "Digital Book");
    t = t.replace(/\s+[—-]\s+.*$/, "");
    if (t.length > 42) t = t.slice(0, 40).replace(/\s+\S*$/, "") + "…";
    return t;
  }

  function bookHref(book) {
    var exam = book.track === "neet" ? "Medical" : "Engineering";
    var payload = encodeURIComponent(JSON.stringify({ step: "modules", bookId: book.id }));
    return "/app.html?exam=" + encodeURIComponent(exam) + "#books/" + payload;
  }

  function el(html) {
    var t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  function renderBooks(list, filter) {
    var shelf = document.getElementById("bookShelf");
    if (!shelf) return;
    var rows = list.filter(function (b) {
      if (filter === "all") return true;
      if (filter === "jee") return b.track === "jee" || b.track === "pyq";
      if (filter === "neet") return b.track === "neet";
      return (b.subject || "").toLowerCase().indexOf(filter) !== -1;
    });
    shelf.innerHTML = "";
    rows.forEach(function (book) {
      var color = coverColor(book.subject);
      var a = el(
        '<a class="book" href="' + bookHref(book) + '">' +
          '<span class="book3d" aria-hidden="true">' +
            '<span class="book3d-shadow"></span>' +
            '<span class="book3d-body" style="--cover:' + color + '">' +
              '<span class="book3d-spine"></span>' +
              '<span class="book3d-pages"></span>' +
              '<span class="book3d-cover" style="background:' + color + '">' +
                '<span class="cover-brand">Quantrex Academy</span>' +
                '<span class="cover-title"></span>' +
                '<span class="cover-sub"></span>' +
              "</span>" +
            "</span>" +
          "</span>" +
          "<h3></h3>" +
          '<span class="tags"></span>' +
          '<span class="book-meta"></span>' +
        "</a>"
      );
      a.querySelector(".cover-title").textContent = coverTitle(book.title);
      a.querySelector(".cover-sub").textContent = book.subject + " · " + (book.exam || "Practice");
      a.querySelector("h3").textContent = book.title;
      var tags = a.querySelector(".tags");
      [book.subject, book.exam, book.badge].filter(Boolean).forEach(function (label) {
        var s = document.createElement("span");
        s.className = "tag";
        s.textContent = label;
        tags.appendChild(s);
      });
      a.querySelector(".book-meta").textContent = book.count
        ? book.count.toLocaleString("en-IN") + " questions"
        : "Open in Digital Books";
      shelf.appendChild(a);
    });
    var note = document.getElementById("bookCount");
    if (note) note.textContent = rows.length + " of " + list.length + " Digital Books";
  }

  function renderArchive(list) {
    var shelf = document.getElementById("archiveShelf");
    if (!shelf) return;
    shelf.innerHTML = "";
    list.forEach(function (book) {
      var color = coverColor(book.subject);
      var a = el(
        '<a class="arch" href="/app.html#archive">' +
          '<span class="arch-book" style="background:' + color + '" aria-hidden="true"></span>' +
          "<span><strong></strong><small></small></span>" +
        "</a>"
      );
      a.querySelector("strong").textContent = book.title;
      a.querySelector("small").textContent = [book.subject, book.classLevel ? "Class " + book.classLevel : ""]
        .filter(Boolean)
        .join(" · ");
      shelf.appendChild(a);
    });
  }

  function bindFilters(books) {
    document.querySelectorAll("[data-book-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.querySelectorAll("[data-book-filter]").forEach(function (b) {
          b.classList.toggle("is-on", b === btn);
        });
        renderBooks(books, btn.getAttribute("data-book-filter"));
      });
    });
  }

  function setTheme(theme, persist) {
    var next = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    document.documentElement.style.background = next === "dark" ? "#0b1220" : "#f4efe6";
    document.documentElement.style.colorScheme = next;
    var meta = document.getElementById("qxThemeColor");
    if (meta) meta.setAttribute("content", next === "dark" ? "#0b1220" : "#f4efe6");
    var themeBtn = document.getElementById("themeBtn");
    if (themeBtn) {
      themeBtn.setAttribute("aria-pressed", next === "dark" ? "true" : "false");
      themeBtn.setAttribute("aria-label", next === "dark" ? "Switch to light mode" : "Switch to dark mode");
    }
    if (persist) {
      try { localStorage.setItem("quantrex_theme", next); } catch (e) {}
    }
  }

  function bindChrome() {
    setTheme(document.documentElement.getAttribute("data-theme"), false);
    var themeBtn = document.getElementById("themeBtn");
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark", true);
      });
    }
    if (window.matchMedia) {
      var media = window.matchMedia("(prefers-color-scheme: dark)");
      var onScheme = function () {
        var saved = null;
        try { saved = localStorage.getItem("quantrex_theme"); } catch (e) {}
        if (saved === "light" || saved === "dark") return;
        setTheme(media.matches ? "dark" : "light", false);
      };
      if (media.addEventListener) media.addEventListener("change", onScheme);
      else if (media.addListener) media.addListener(onScheme);
    }
    var menuBtn = document.getElementById("menuBtn");
    var drawer = document.getElementById("navDrawer");
    if (menuBtn && drawer) {
      menuBtn.addEventListener("click", function () {
        var open = drawer.classList.toggle("is-open");
        menuBtn.setAttribute("aria-expanded", String(open));
      });
      drawer.querySelectorAll("a").forEach(function (a) {
        a.addEventListener("click", function () {
          drawer.classList.remove("is-open");
          menuBtn.setAttribute("aria-expanded", "false");
        });
      });
    }
    var nav = document.getElementById("qxNav");
    var mob = document.getElementById("mobCta");
    var hero = document.getElementById("hero");
    function onScroll() {
      var y = window.scrollY || 0;
      if (nav) nav.classList.toggle("is-scrolled", y > 8);
      if (mob && hero) mob.classList.toggle("is-visible", y > hero.offsetHeight - 80);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    var yr = document.getElementById("yr");
    if (yr) yr.textContent = String(new Date().getFullYear());
  }

  function bindSample() {
    var QDATA = {
      math: {
        meta: "JEE Main PYQ · Circles & Tangents",
        stem: "From an external point P at distance 13 cm from the centre O of a circle of radius 5 cm, a tangent PT is drawn. Find the length of tangent PT.",
        fig: document.getElementById("qFig") ? document.getElementById("qFig").innerHTML : "",
        opts: [["A", "10 cm", 0], ["B", "12 cm", 1], ["C", "11.5 cm", 0], ["D", "√194 cm", 0]]
      },
      phys: {
        meta: "NCERT Class 11 Physics · Laws of Motion",
        stem: "A block of mass 4 kg slides down a frictionless incline of angle 30° (take g = 10 m/s²). What is its acceleration along the plane?",
        fig: '<svg viewBox="0 0 300 132" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Frictionless 30 degree inclined plane with 4 kg block"><polygon points="36,112 264,112 264,26" fill="#EFF4FF" stroke="#1565C0" stroke-width="2"/><path d="M74 112 A38 38 0 0 0 69 99" stroke="#0f6e56" stroke-width="1.8" fill="none"/><g transform="translate(154,67) rotate(-20.6)"><rect x="-18" y="-22" width="36" height="22" rx="3" fill="#0f6e56" fill-opacity=".18" stroke="#0f6e56" stroke-width="2"/><text x="-11" y="-7" font-family="system-ui,sans-serif" font-size="10.5" font-weight="700" fill="#1b2430">4 kg</text></g><line x1="136" y1="74" x2="96" y2="89" stroke="#1565C0" stroke-width="2"/><polyline points="103,80 96,89 107,91" fill="none" stroke="#1565C0" stroke-width="2"/><text x="79" y="106" font-family="system-ui,sans-serif" font-size="11.5" font-weight="700" fill="#0f6e56">30°</text><text x="88" y="75" font-family="system-ui,sans-serif" font-size="11.5" font-weight="700" fill="#1565C0">a = ?</text></svg>',
        opts: [["A", "2.5 m/s²", 0], ["B", "5.0 m/s²", 1], ["C", "8.66 m/s²", 0], ["D", "10.0 m/s²", 0]]
      }
    };
    var qMeta = document.getElementById("qMeta");
    var qStem = document.getElementById("qStem");
    var qFig = document.getElementById("qFig");
    var qOpts = document.getElementById("qOpts");
    var qFb = document.getElementById("qFb");
    var qFbTxt = document.getElementById("qFbTxt");
    if (!qOpts) return;
    function bindOpts() {
      qOpts.querySelectorAll(".q-opt").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var ok = btn.getAttribute("data-ok") === "1";
          qOpts.querySelectorAll(".q-opt").forEach(function (b) {
            b.classList.remove("is-correct", "is-wrong");
            if (b.getAttribute("data-ok") === "1") b.classList.add("is-correct");
          });
          if (!ok) btn.classList.add("is-wrong");
          qFbTxt.textContent = ok ? "Correct. Nice work." : "Not quite. The correct option is highlighted.";
          qFbTxt.className = "q-fb-txt " + (ok ? "ok" : "err");
          qFb.hidden = false;
        });
      });
    }
    bindOpts();
    document.querySelectorAll(".q-tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        var item = QDATA[tab.getAttribute("data-q")];
        if (!item) return;
        document.querySelectorAll(".q-tab").forEach(function (t) {
          var active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        qMeta.textContent = item.meta;
        qStem.textContent = item.stem;
        qFig.innerHTML = item.fig;
        qOpts.innerHTML = item.opts.map(function (o) {
          return '<button class="q-opt" type="button" data-ok="' + o[2] + '"><span class="opt-k">' + o[0] + "</span><span>" + o[1] + "</span></button>";
        }).join("");
        qFb.hidden = true;
        bindOpts();
      });
    });
  }

  bindChrome();
  bindSample();

  fetch("/assets/qx-home-catalog.json", { cache: "no-cache" })
    .then(function (r) { return r.json(); })
    .then(function (data) {
      renderBooks(data.books || [], "all");
      bindFilters(data.books || []);
      renderArchive(data.archive || []);
      var bookStat = document.getElementById("statBooks");
      if (bookStat && data.stats) bookStat.textContent = String(data.stats.digitalBooks);
      var archStat = document.getElementById("statArchive");
      if (archStat && data.stats) archStat.textContent = String(data.stats.archiveBooks);
    })
    .then(function () {
      if (location.hash) {
        var target = document.querySelector(location.hash);
        if (target) target.scrollIntoView();
      }
    })
    .catch(function () {
      var shelf = document.getElementById("bookShelf");
      if (shelf) shelf.innerHTML = '<p>Digital Books open after sign-in. <a href="/app.html#books">Open Digital Books</a></p>';
    });
})();
