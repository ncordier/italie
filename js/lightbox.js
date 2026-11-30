(function () {
  'use strict';
  var triggers = Array.prototype.slice.call(document.querySelectorAll('[data-full]'));
  if (!triggers.length) return;

  var overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Visionneuse photo');
  overlay.innerHTML =
    '<button type="button" class="lb-close" aria-label="Fermer">&times;</button>' +
    '<button type="button" class="lb-prev" aria-label="Photo précédente">&#10094;</button>' +
    '<figure class="lb-figure"><img class="lb-img" alt=""><figcaption class="lb-caption"></figcaption></figure>' +
    '<button type="button" class="lb-next" aria-label="Photo suivante">&#10095;</button>' +
    '<div class="lb-counter" aria-live="polite"></div>';
  document.body.appendChild(overlay);

  var img = overlay.querySelector('.lb-img');
  var caption = overlay.querySelector('.lb-caption');
  var counter = overlay.querySelector('.lb-counter');

  var items = triggers.map(function (el) {
    var thumbImg = el.querySelector('img');
    return {
      full: el.getAttribute('data-full'),
      caption: el.getAttribute('data-caption') || '',
      alt: thumbImg ? thumbImg.alt : ''
    };
  });

  var current = 0;
  var lastFocus = null;

  function show(i) {
    current = (i + items.length) % items.length;
    img.src = items[current].full;
    img.alt = items[current].alt;
    caption.textContent = items[current].caption;
    counter.textContent = (current + 1) + ' / ' + items.length;
  }

  function open(i) {
    lastFocus = document.activeElement;
    show(i);
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    overlay.querySelector('.lb-close').focus();
  }

  function close() {
    overlay.hidden = true;
    img.src = '';
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }

  triggers.forEach(function (el, i) {
    el.addEventListener('click', function () { open(i); });
  });
  overlay.querySelector('.lb-close').addEventListener('click', close);
  overlay.querySelector('.lb-prev').addEventListener('click', function () { show(current - 1); });
  overlay.querySelector('.lb-next').addEventListener('click', function () { show(current + 1); });
  overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
  document.addEventListener('keydown', function (e) {
    if (overlay.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(current - 1);
    else if (e.key === 'ArrowRight') show(current + 1);
  });
})();
