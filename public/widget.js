/**
 * ResortCRM Booking Widget
 * Embed on any website: <script src="https://yourdomain.com/widget.js" data-resort="your-resort-slug"></script>
 * Optional attributes:
 *   data-resort   — resort slug (required)
 *   data-color    — primary color (default: #4f46e5)
 *   data-label    — button label (default: "Book Now")
 *   data-position — "bottom-right" | "bottom-left" | "inline" (default: bottom-right)
 *   data-app-url  — base URL of the booking app (default: auto-detected from script src)
 */
(function () {
  "use strict";

  var script = document.currentScript || (function () {
    var scripts = document.getElementsByTagName("script");
    return scripts[scripts.length - 1];
  })();

  var resortSlug = script.getAttribute("data-resort");
  if (!resortSlug) {
    console.warn("[ResortCRM Widget] data-resort attribute is required.");
    return;
  }

  var primaryColor = script.getAttribute("data-color") || "#4f46e5";
  var buttonLabel = script.getAttribute("data-label") || "Book Now";
  var position = script.getAttribute("data-position") || "bottom-right";

  // Derive app base URL from script src (e.g. https://resortcrm.vercel.app)
  var scriptSrc = script.src || "";
  var appUrl = script.getAttribute("data-app-url") ||
    (scriptSrc ? scriptSrc.replace(/\/widget\.js.*$/, "") : "");

  var bookingUrl = appUrl + "/book/" + encodeURIComponent(resortSlug);

  // ─── Inject Styles ───────────────────────────────────────────
  var style = document.createElement("style");
  style.textContent = [
    ".rcb-btn{display:inline-flex;align-items:center;gap:6px;background:" + primaryColor + ";color:#fff;",
    "border:none;border-radius:12px;padding:12px 22px;font-size:14px;font-weight:600;",
    "cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.18);transition:transform .15s,box-shadow .15s;}",
    ".rcb-btn:hover{transform:translateY(-2px);box-shadow:0 6px 20px rgba(0,0,0,.25);}",
    ".rcb-btn:active{transform:translateY(0);}",
    ".rcb-fab{position:fixed;z-index:99999;bottom:24px;}",
    ".rcb-fab.bottom-right{right:24px;}",
    ".rcb-fab.bottom-left{left:24px;}",
    ".rcb-modal-backdrop{display:none;position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.5);}",
    ".rcb-modal-backdrop.open{display:flex;align-items:center;justify-content:center;}",
    ".rcb-modal{background:#fff;border-radius:16px;overflow:hidden;",
    "width:min(540px,96vw);height:min(680px,92vh);display:flex;flex-direction:column;}",
    ".rcb-modal-header{padding:12px 16px;display:flex;align-items:center;justify-content:space-between;",
    "border-bottom:1px solid #e2e8f0;background:" + primaryColor + ";}",
    ".rcb-modal-title{color:#fff;font-size:15px;font-weight:600;margin:0;}",
    ".rcb-modal-close{background:rgba(255,255,255,.2);border:none;color:#fff;",
    "border-radius:50%;width:28px;height:28px;cursor:pointer;font-size:16px;",
    "display:flex;align-items:center;justify-content:center;}",
    ".rcb-modal-close:hover{background:rgba(255,255,255,.35);}",
    ".rcb-iframe{flex:1;border:none;width:100%;}"
  ].join("");
  document.head.appendChild(style);

  // ─── Create Modal ─────────────────────────────────────────────
  var backdrop = document.createElement("div");
  backdrop.className = "rcb-modal-backdrop";
  backdrop.innerHTML = [
    '<div class="rcb-modal">',
    '  <div class="rcb-modal-header">',
    '    <p class="rcb-modal-title">Book Your Stay</p>',
    '    <button class="rcb-modal-close" aria-label="Close">✕</button>',
    '  </div>',
    '  <iframe class="rcb-iframe" title="Booking" loading="lazy"></iframe>',
    '</div>'
  ].join("");
  document.body.appendChild(backdrop);

  var iframe = backdrop.querySelector(".rcb-iframe");
  var closeBtn = backdrop.querySelector(".rcb-modal-close");

  function openModal() {
    if (iframe && !iframe.src) iframe.src = bookingUrl;
    backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    backdrop.classList.remove("open");
    document.body.style.overflow = "";
  }

  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  backdrop.addEventListener("click", function (e) {
    if (e.target === backdrop) closeModal();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeModal();
  });

  // ─── Create Button ────────────────────────────────────────────
  var btn = document.createElement("button");
  btn.className = "rcb-btn" + (position !== "inline" ? " rcb-fab " + position : "");
  btn.setAttribute("aria-label", buttonLabel);
  btn.innerHTML = "<span>🏨</span><span>" + buttonLabel + "</span>";
  btn.addEventListener("click", openModal);

  if (position === "inline") {
    script.parentNode.insertBefore(btn, script.nextSibling);
  } else {
    document.body.appendChild(btn);
  }

  // ─── Public API ───────────────────────────────────────────────
  window.ResortBooking = window.ResortBooking || {};
  window.ResortBooking[resortSlug] = { open: openModal, close: closeModal };
})();
