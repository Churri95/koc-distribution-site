document.addEventListener("DOMContentLoaded", () => {
  initBurgerMenu();
  initFooterYear();
  initCookieConsent();
});

/* =========================
   BURGER MENU
========================= */
function initBurgerMenu() {
  const burger = document.querySelector(".burger");
  const panel = document.getElementById("mobilePanel");
  if (!burger || !panel) return;

  const close = () => {
    panel.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
  };

  burger.addEventListener("click", () => {
    const isOpen = panel.classList.toggle("open");
    burger.setAttribute("aria-expanded", String(isOpen));
  });

  panel.querySelectorAll("a").forEach((a) => a.addEventListener("click", close));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 900) close();
  });
}

/* =========================
   FOOTER YEAR
========================= */
function initFooterYear() {
  const y = document.getElementById("year");
  if (y) y.textContent = String(new Date().getFullYear());
}

/* =========================
   COOKIES CONSENT (Banner + Modal)
========================= */
function initCookieConsent() {
  const KEY = "koc_cookie_consent_v1";
  const MAX_AGE_DAYS = 395; // ~13 mois (CNIL recommande 13 mois max)

  const nowISO = () => new Date().toISOString();

  const safeJSONParse = (raw) => {
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const read = () => safeJSONParse(localStorage.getItem(KEY));

  const isExpired = (payload) => {
    if (!payload || !payload.updatedAt) return true;
    const updated = new Date(payload.updatedAt).getTime();
    if (!Number.isFinite(updated)) return true;
    const ageMs = Date.now() - updated;
    const maxMs = MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
    return ageMs > maxMs;
  };

  const clearConsent = () => {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    delete document.documentElement.dataset.consentAnalytics;
    delete document.documentElement.dataset.consentMarketing;
  };

  const applyFlags = (payload) => {
    document.documentElement.dataset.consentAnalytics = payload.analytics ? "1" : "0";
    document.documentElement.dataset.consentMarketing = payload.marketing ? "1" : "0";
  };

  const write = (consent) => {
    const payload = {
      necessary: true,
      analytics: !!consent.analytics,
      marketing: !!consent.marketing,
      updatedAt: nowISO(),
      version: 1,
    };

    try {
      localStorage.setItem(KEY, JSON.stringify(payload));
    } catch {
      // Si storage bloqué, on se contente d'appliquer les flags en session
    }
    applyFlags(payload);

    // Ici (plus tard), tu pourras charger GA/Pixel uniquement si payload.analytics/marketing = true.
    return payload;
  };

  /* ---------- URL helpers (liens corrects depuis / et /pages/) ---------- */
  const inPagesFolder = () => {
    const p = window.location.pathname || "";
    return p.includes("/pages/") || p.endsWith("/pages");
  };

  const urlTo = (pageFilename) => {
    // Ex: pageFilename = "cookies.html"
    // Depuis /pages/* -> "cookies.html"
    // Depuis / -> "pages/cookies.html"
    return inPagesFolder() ? pageFilename : `pages/${pageFilename}`;
  };

  /* ---------- Focus trap (accessibilité modal) ---------- */
  const getFocusable = (root) => {
    return Array.from(
      root.querySelectorAll(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.offsetParent !== null);
  };

  const openPrefs = () => {
    if (document.getElementById("cookieModal")) return;

    const current = read() && !isExpired(read()) ? read() : { analytics: false, marketing: false };

    const overlay = document.createElement("div");
    overlay.id = "cookieModal";
    overlay.className = "cookie-modal-overlay";
    overlay.setAttribute("role", "presentation");

    const modal = document.createElement("div");
    modal.className = "cookie-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "cookieModalTitle");

    modal.innerHTML = `
      <div class="cookie-modal-head">
        <div>
          <div class="cookie-modal-title" id="cookieModalTitle">Préférences cookies</div>
          <div class="cookie-modal-sub">
            Les cookies nécessaires sont toujours actifs. Vous pouvez activer ou refuser les cookies optionnels.
          </div>
        </div>
        <button class="btn" type="button" data-close style="padding:10px 12px;">Fermer</button>
      </div>

      <div class="cookie-cards">
        <div class="cookie-card">
          <div class="cookie-card-row">
            <div>
              <div class="cookie-card-title">Nécessaires</div>
              <div class="cookie-card-desc">Fonctionnement du site, sécurité, mémorisation de votre choix.</div>
            </div>
            <div class="cookie-pill" aria-label="Cookies nécessaires actifs">Actifs</div>
          </div>
        </div>

        <label class="cookie-card cookie-toggle">
          <div>
            <div class="cookie-card-title">Mesure d’audience</div>
            <div class="cookie-card-desc">Statistiques de visite (optionnel).</div>
          </div>
          <input type="checkbox" id="cAnalytics" ${current.analytics ? "checked" : ""}>
        </label>

        <label class="cookie-card cookie-toggle">
          <div>
            <div class="cookie-card-title">Marketing</div>
            <div class="cookie-card-desc">Personnalisation / marketing (optionnel).</div>
          </div>
          <input type="checkbox" id="cMarketing" ${current.marketing ? "checked" : ""}>
        </label>
      </div>

      <div class="cookie-actions">
        <button class="btn" type="button" data-reject>Tout refuser</button>
        <button class="btn" type="button" data-save>Enregistrer</button>
        <button class="btn primary" type="button" data-accept>Tout accepter</button>
      </div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    const previouslyFocused = document.activeElement;

    const cleanupEsc = () => document.removeEventListener("keydown", onEsc);
    const close = () => {
      cleanupEsc();
      overlay.remove();
      if (previouslyFocused && typeof previouslyFocused.focus === "function") {
        previouslyFocused.focus();
      }
    };

    // click dehors => close
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close();
    });

    // bouton close
    modal.querySelector("[data-close]")?.addEventListener("click", close);

    // ESC close (et cleanup dans close aussi)
    const onEsc = (e) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onEsc);

    // Focus trap
    const focusables = getFocusable(modal);
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    modal.addEventListener("keydown", (e) => {
      if (e.key !== "Tab" || focusables.length === 0) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    // Focus initial
    (modal.querySelector("#cAnalytics") || modal.querySelector("[data-close]") || first)?.focus?.();

    // Actions
    modal.querySelector("[data-reject]")?.addEventListener("click", () => {
      write({ analytics: false, marketing: false });
      close();
    });

    modal.querySelector("[data-accept]")?.addEventListener("click", () => {
      write({ analytics: true, marketing: true });
      close();
    });

    modal.querySelector("[data-save]")?.addEventListener("click", () => {
      const analytics = !!modal.querySelector("#cAnalytics")?.checked;
      const marketing = !!modal.querySelector("#cMarketing")?.checked;
      write({ analytics, marketing });
      close();
    });
  };

  const showBanner = () => {
    if (document.getElementById("cookieBanner")) return;

    const banner = document.createElement("div");
    banner.id = "cookieBanner";
    banner.className = "cookie-banner";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Bandeau cookies");

    const cookiesUrl = urlTo("cookies.html");

    banner.innerHTML = `
      <div class="cookie-banner-inner">
        <div class="cookie-banner-text">
          <div class="cookie-banner-title">Cookies</div>
          <div class="cookie-banner-desc">
            Cookies nécessaires actifs. Cookies optionnels uniquement avec votre accord.
            <a href="${cookiesUrl}">En savoir plus</a>
          </div>
        </div>

        <div class="cookie-banner-actions">
          <button class="btn" type="button" data-settings>Personnaliser</button>
          <button class="btn" type="button" data-reject>Refuser</button>
          <button class="btn primary" type="button" data-accept>Tout accepter</button>
        </div>
      </div>
    `;

    document.body.appendChild(banner);

    const remove = () => banner.remove();

    banner.querySelector("[data-accept]")?.addEventListener("click", () => {
      write({ analytics: true, marketing: true });
      remove();
    });

    banner.querySelector("[data-reject]")?.addEventListener("click", () => {
      write({ analytics: false, marketing: false });
      remove();
    });

    banner.querySelector("[data-settings]")?.addEventListener("click", () => {
      remove();
      openPrefs();
    });
  };

  // Lien "Gérer les cookies"
  document.querySelectorAll("[data-open-cookie-prefs]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      openPrefs();
    });
  });

  // Charger consentement existant + expiration 13 mois
  const existing = read();
  if (!existing || isExpired(existing)) {
    clearConsent();
    window.addEventListener("load", showBanner);
  } else {
    // ré-applique flags (sans réécrire updatedAt)
    applyFlags({
      analytics: !!existing.analytics,
      marketing: !!existing.marketing,
    });
  }
}
