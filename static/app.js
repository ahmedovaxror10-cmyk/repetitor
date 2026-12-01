/* ==========================================================================
   KURS.TOP — Interactive Motion Layer
   - Apple-style Light/Dark Theme Toggle
   - Smooth Gliding Select Indicators (Nav, Segmented Control, Tabs, Mobile Dock)
   - Scroll-linked Parallax & Reveal Animations
   ========================================================================== */

(function () {
  "use strict";

  var prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* --------------------------------------------------------------------------
     1. APPLE-STYLE THEME TOGGLE
     -------------------------------------------------------------------------- */
  function initThemeToggle() {
    var toggle = document.getElementById("themeToggle");
    if (!toggle) return;

    function applyTheme(nextTheme, animate) {
      var root = document.documentElement;
      if (animate) {
        root.classList.add("theme-transitioning");
        window.setTimeout(function () {
          root.classList.remove("theme-transitioning");
        }, 380);
      }
      root.setAttribute("data-theme", nextTheme);
      toggle.setAttribute("aria-pressed", String(nextTheme === "dark"));

      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute("content", nextTheme === "dark" ? "#09090b" : "#f8fafc");
      }
      try {
        localStorage.setItem("kurs-theme", nextTheme);
      } catch (e) {}
    }

    var current = document.documentElement.getAttribute("data-theme") || "light";
    toggle.setAttribute("aria-pressed", String(current === "dark"));

    toggle.addEventListener("click", function () {
      var cur = document.documentElement.getAttribute("data-theme") || "light";
      var next = cur === "dark" ? "light" : "dark";
      applyTheme(next, true);
    });
  }

  /* --------------------------------------------------------------------------
     2. SMOOTH GLIDING SELECT INDICATORS
     -------------------------------------------------------------------------- */
  function initGlidingGroup(containerSelector, itemSelector, activeSelector, indicatorClass, options) {
    var containers = document.querySelectorAll(containerSelector);
    if (!containers.length) return;

    options = options || {};

    containers.forEach(function (container) {
      var items = Array.prototype.slice.call(container.querySelectorAll(itemSelector));
      if (!items.length) return;

      var indicator = container.querySelector("." + indicatorClass);
      if (!indicator) {
        indicator = document.createElement("span");
        indicator.className = indicatorClass;
        indicator.setAttribute("aria-hidden", "true");
        container.insertBefore(indicator, container.firstChild);
      }

      items.forEach(function (el) {
        el.classList.add("has-indicator");
      });

      function moveTo(target, immediate) {
        if (!target) {
          indicator.style.opacity = "0";
          return;
        }
        var cRect = container.getBoundingClientRect();
        var tRect = target.getBoundingClientRect();
        if (tRect.width === 0) return;

        var offsetX = tRect.left - cRect.left + container.scrollLeft;
        var offsetY = tRect.top - cRect.top;

        if (immediate) {
          indicator.style.transition = "none";
        }
        indicator.style.width = tRect.width + "px";
        indicator.style.height = tRect.height + "px";
        indicator.style.top = "0";
        indicator.style.transform = "translate3d(" + offsetX + "px, " + offsetY + "px, 0)";
        indicator.style.opacity = "1";

        if (immediate) {
          // Force reflow before restoring transition
          void indicator.offsetWidth;
          indicator.style.transition = "";
        }
      }

      function getActive() {
        return container.querySelector(activeSelector);
      }

      // Initial placement
      requestAnimationFrame(function () {
        moveTo(getActive(), true);
      });

      // Hover preview on desktop nav or segmented items
      if (options.hoverPreview) {
        items.forEach(function (item) {
          item.addEventListener("mouseenter", function () {
            moveTo(item, false);
          });
        });
        container.addEventListener("mouseleave", function () {
          moveTo(getActive(), false);
        });
      }

      // Click updates (for client-side tabs or instant feedback before navigation)
      items.forEach(function (item) {
        item.addEventListener("click", function () {
          if (options.onClickSetActive) {
            items.forEach(function (other) {
              other.classList.remove("active");
            });
            item.classList.add("active");
          }
          moveTo(item, false);
        });
      });

      window.addEventListener("resize", function () {
        moveTo(getActive(), true);
      });
    });
  }

  function initAllIndicators() {
    initGlidingGroup(".desktop-nav", ".nav-item", ".nav-item.active", "nav-indicator", {
      hoverPreview: true
    });
    initGlidingGroup(".segmented-control", ".segment", ".segment.active", "segment-indicator", {
      hoverPreview: true
    });
    initGlidingGroup(".admin-tabs", ".admin-tab", ".admin-tab.active", "tab-indicator", {
      onClickSetActive: true
    });
    initGlidingGroup(".pastki", ".pastki-item", ".pastki-item.faol", "dock-indicator", {});
  }

  /* --------------------------------------------------------------------------
     3. SCROLL PARALLAX & HEADER SCROLL STATE
     -------------------------------------------------------------------------- */
  function initScrollParallax() {
    var header = document.querySelector(".site-header");
    var glow = document.querySelector(".ambient-glow");
    var parallaxNodes = Array.prototype.slice.call(
      document.querySelectorAll("[data-parallax]")
    );

    var ticking = false;

    function update() {
      ticking = false;
      var scrollY = window.scrollY || window.pageYOffset || 0;

      if (header) {
        if (scrollY > 18) {
          header.classList.add("is-scrolled");
        } else {
          header.classList.remove("is-scrolled");
        }
      }

      if (prefersReducedMotion) return;

      var isMobile = window.innerWidth <= 768;
      var damp = isMobile ? 0.45 : 1;

      if (glow) {
        var glowShift = Math.min(scrollY * 0.16 * damp, 140);
        glow.style.transform = "translate3d(-50%, " + glowShift + "px, 0)";
      }

      for (var i = 0; i < parallaxNodes.length; i++) {
        var el = parallaxNodes[i];
        var speed = parseFloat(el.getAttribute("data-parallax")) || 0;
        if (speed === 0) continue;
        // Clamp offset to keep layout crisp and overlap-free
        var raw = scrollY * speed * damp;
        var clamped = Math.max(-28, Math.min(28, raw));
        el.style.transform = "translate3d(0, " + clamped.toFixed(2) + "px, 0)";
      }
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
  }

  /* --------------------------------------------------------------------------
     4. SCROLL REVEAL (IntersectionObserver)
     -------------------------------------------------------------------------- */
  function initScrollReveal() {
    var targets = document.querySelectorAll(
      ".reveal-on-scroll, .metric-card, .apple-surface-card"
    );
    if (!targets.length) return;

    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      targets.forEach(function (el) {
        el.classList.add("is-visible");
      });
      return;
    }

    targets.forEach(function (el) {
      if (!el.classList.contains("reveal-on-scroll")) {
        el.classList.add("reveal-on-scroll");
      }
    });

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );

    targets.forEach(function (el) {
      observer.observe(el);
    });
  }

  /* --------------------------------------------------------------------------
     5. FILE UPLOAD PREVIEW
     -------------------------------------------------------------------------- */
  function initFileInputs() {
    var inputs = document.querySelectorAll(".file-input-native");
    inputs.forEach(function (input) {
      var box = input.closest(".file-upload-box");
      var prompt = box ? box.querySelector(".file-prompt") : null;
      if (!prompt) return;
      input.addEventListener("change", function () {
        if (input.files && input.files.length > 0) {
          prompt.textContent = input.files[0].name;
        }
      });
    });
  }

  /* --------------------------------------------------------------------------
     BOOT
     -------------------------------------------------------------------------- */
  document.addEventListener("DOMContentLoaded", function () {
    initThemeToggle();
    initAllIndicators();
    initScrollParallax();
    initScrollReveal();
    initFileInputs();
  });
})();
