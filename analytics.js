(() => {
  if (window.self !== window.top) return;
  const id = "G-YXYG9BY9Z5";
  const key = "cybershark.analytics.v1";
  const disable = "ga-disable-" + id;
  let loaded = false;
  const banner = document.createElement("section");
  banner.className = "cs-consent";
  banner.setAttribute("aria-label", "Analytics cookies");
  banner.innerHTML = `
    <p><strong>Analytics cookies</strong>May we use Google Analytics to measure page visits and traffic sources?
    The site works without it. Change your choice in Cookie settings.</p>
    <div><button type="button" value="decline">Decline</button>
    <button type="button" value="allow">Allow analytics</button></div>`;
  const settings = document.createElement("button");
  settings.type = "button";
  settings.className = "cs-settings";
  settings.textContent = "Cookie settings";
  (document.querySelector(".footer-links") || document.body).append(settings);
  document.body.append(banner);

  function apply(choice) {
    const allow = choice === "allow";
    banner.hidden = allow || choice === "decline";
    window[disable] = !allow;
    if (!allow) {
      for (const name of ["_ga", "_ga_" + id.slice(2)]) {
        const clear = name + "=; Max-Age=0; Path=/";
        document.cookie = clear;
        document.cookie = clear + "; Domain=" + location.hostname;
      }
      if (loaded) window.gtag("consent", "update", { analytics_storage: "denied" });
      return;
    }
    if (loaded) {
      window.gtag("consent", "update", { analytics_storage: "granted" });
      return;
    }
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", {
      analytics_storage: "granted", ad_storage: "denied",
      ad_user_data: "denied", ad_personalization: "denied",
    });
    window.gtag("js", new Date());
    window.gtag("config", id, {
      page_location: location.origin + location.pathname,
      page_referrer: document.referrer ? new URL(document.referrer).origin : "",
      allow_google_signals: false, allow_ad_personalization_signals: false, cookie_domain: "none",
    });
    const tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.append(tag);
  }

  settings.onclick = () => {
    banner.hidden = false;
    banner.querySelector("button").focus();
  };
  for (const button of banner.querySelectorAll("button")) {
    button.onclick = () => {
      try { localStorage.setItem(key, button.value); } catch { /* Page-only choice. */ }
      apply(button.value);
      settings.focus({ preventScroll: true });
    };
  }
  function restore() {
    let choice;
    try { choice = localStorage.getItem(key); } catch { /* Ask on each visit. */ }
    apply(choice);
  }
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) restore();
  });
  window.addEventListener("pageshow", event => { if (event.persisted) restore(); });
  restore();
})();
