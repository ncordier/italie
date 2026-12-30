(function () {
  'use strict';
  var triggers = Array.prototype.slice.call(document.querySelectorAll('[data-lightbox]'));
  if (!triggers.length) return;

  var overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.id = 'lightbox-dialog';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Visionneuse photo');
  overlay.setAttribute('aria-describedby', 'lb-caption');
  overlay.innerHTML =
    '<button type="button" class="lb-close" aria-label="Fermer">&times;</button>' +
    '<button type="button" class="lb-prev" aria-label="Photo précédente">&#10094;</button>' +
    '<figure class="lb-figure"><img class="lb-img" alt="" sizes="(max-width: 1000px) 88vw, 1000px"><figcaption class="lb-caption" id="lb-caption"></figcaption></figure>' +
    '<button type="button" class="lb-next" aria-label="Photo suivante">&#10095;</button>' +
    '<div class="lb-counter" aria-hidden="true"></div>' +
    '<div class="lb-status" aria-live="polite" aria-atomic="true"></div>';
  document.body.appendChild(overlay);

  var pageContent = Array.prototype.slice.call(document.body.children).filter(function (el) {
    return el !== overlay;
  });
  var img = overlay.querySelector('.lb-img');
  var caption = overlay.querySelector('.lb-caption');
  var counter = overlay.querySelector('.lb-counter');
  var status = overlay.querySelector('.lb-status');
  var closeButton = overlay.querySelector('.lb-close');
  var prevButton = overlay.querySelector('.lb-prev');
  var nextButton = overlay.querySelector('.lb-next');

  var items = triggers.map(function (el) {
    var thumbImg = el.querySelector('img');
    return {
      full: el.getAttribute('href'),
      srcset: el.getAttribute('data-srcset') || '',
      caption: el.getAttribute('data-caption') || '',
      alt: thumbImg ? thumbImg.alt : ''
    };
  });

  triggers.forEach(function (el) {
    el.setAttribute('aria-haspopup', 'dialog');
    el.setAttribute('aria-controls', overlay.id);
  });

  if (items.length < 2) {
    prevButton.hidden = true;
    nextButton.hidden = true;
    counter.hidden = true;
  }

  var current = 0;
  var lastFocus = null;

  function setBackgroundInert(inert) {
    pageContent.forEach(function (el) {
      if (inert) {
        el.setAttribute('inert', '');
      } else {
        el.removeAttribute('inert');
      }
    });
  }

  function show(i) {
    current = (i + items.length) % items.length;
    img.srcset = items[current].srcset;
    img.src = items[current].full;
    img.alt = items[current].alt;
    caption.textContent = items[current].caption;
    counter.textContent = (current + 1) + ' / ' + items.length;
    var description = items[current].caption || items[current].alt;
    status.textContent = 'Photo ' + (current + 1) + ' sur ' + items.length +
      (description ? ' : ' + description : '');
  }

  function open(i) {
    lastFocus = document.activeElement;
    show(i);
    overlay.hidden = false;
    setBackgroundInert(true);
    document.body.style.overflow = 'hidden';
    closeButton.focus();
  }

  function close() {
    overlay.hidden = true;
    setBackgroundInert(false);
    img.removeAttribute('src');
    img.removeAttribute('srcset');
    status.textContent = '';
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }

  function trapFocus(e) {
    var focusable = Array.prototype.slice.call(
      overlay.querySelectorAll('button:not([hidden])')
    );
    if (!focusable.length) return;
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    var activeIndex = focusable.indexOf(document.activeElement);
    if (activeIndex === -1) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    } else if (e.shiftKey && activeIndex === 0) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && activeIndex === focusable.length - 1) {
      e.preventDefault();
      first.focus();
    }
  }

  triggers.forEach(function (el, i) {
    el.addEventListener('click', function (e) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      open(i);
    });
  });
  closeButton.addEventListener('click', close);
  prevButton.addEventListener('click', function () { show(current - 1); });
  nextButton.addEventListener('click', function () { show(current + 1); });
  overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
  document.addEventListener('keydown', function (e) {
    if (overlay.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      trapFocus(e);
    } else if (items.length > 1 && e.key === 'ArrowLeft') {
      e.preventDefault();
      show(current - 1);
    } else if (items.length > 1 && e.key === 'ArrowRight') {
      e.preventDefault();
      show(current + 1);
    }
  });
})();
