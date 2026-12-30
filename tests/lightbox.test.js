const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'lightbox.js'), 'utf8');

function makeEvent(init) {
  return {
    target: init.target || null,
    button: init.button === undefined ? 0 : init.button,
    metaKey: Boolean(init.metaKey),
    ctrlKey: Boolean(init.ctrlKey),
    shiftKey: Boolean(init.shiftKey),
    altKey: Boolean(init.altKey),
    key: init.key || '',
    defaultPrevented: false,
    preventDefault() {
      this.defaultPrevented = true;
    }
  };
}

function matches(element, selector) {
  if (selector === '[data-lightbox]') return element.hasAttribute('data-lightbox');
  if (selector === 'button:not([hidden])') {
    return element.tagName === 'BUTTON' && !element.hidden && !element.hasAttribute('hidden');
  }
  if (selector.startsWith('.')) {
    return element.className.split(/\s+/).includes(selector.slice(1));
  }
  return element.tagName === selector.toUpperCase();
}

function queryAll(root, selector) {
  const results = [];
  function visit(element) {
    for (const child of element.children) {
      if (matches(child, selector)) results.push(child);
      visit(child);
    }
  }
  visit(root);
  return results;
}

class FakeElement {
  constructor(tagName, ownerDocument) {
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = ownerDocument;
    this.children = [];
    this.parentNode = null;
    this.attributes = {};
    this.listeners = {};
    this.className = '';
    this.id = '';
    this.hidden = false;
    this.style = {};
    this.textContent = '';
    this.alt = '';
    this.src = '';
    this.srcset = '';
  }

  setAttribute(name, value) {
    const text = String(value);
    this.attributes[name] = text;
    if (name === 'class') this.className = text;
    if (name === 'id') this.id = text;
    if (name === 'hidden') this.hidden = true;
    if (name === 'src') this.src = text;
    if (name === 'srcset') this.srcset = text;
  }

  getAttribute(name) {
    if (name === 'class' && this.className) return this.className;
    if (name === 'id' && this.id) return this.id;
    if (name === 'src' && this.src) return this.src;
    if (name === 'srcset' && this.srcset) return this.srcset;
    if (name === 'hidden' && this.hidden) return '';
    return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
  }

  hasAttribute(name) {
    if (name === 'hidden' && this.hidden) return true;
    if (name === 'class' && this.className) return true;
    if (name === 'id' && this.id) return true;
    if (name === 'src' && this.src) return true;
    if (name === 'srcset' && this.srcset) return true;
    return Object.prototype.hasOwnProperty.call(this.attributes, name);
  }

  removeAttribute(name) {
    delete this.attributes[name];
    if (name === 'hidden') this.hidden = false;
    if (name === 'src') this.src = '';
    if (name === 'srcset') this.srcset = '';
  }

  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  addEventListener(type, listener) {
    if (!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(listener);
  }

  emit(type, init = {}) {
    const event = makeEvent({ target: this, ...init });
    for (const listener of this.listeners[type] || []) listener.call(this, event);
    return event;
  }

  focus() {
    this.ownerDocument.activeElement = this;
  }

  querySelectorAll(selector) {
    return queryAll(this, selector);
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }

  set innerHTML(html) {
    this.children = [];
    const stack = [this];
    const tokens = html.match(/<[^>]+>|[^<]+/g) || [];
    for (const token of tokens) {
      if (token.startsWith('</')) {
        stack.pop();
        continue;
      }
      if (token.startsWith('<')) {
        const match = token.match(/^<([a-zA-Z0-9]+)([^>]*)>$/);
        if (!match) throw new Error(`Unsupported markup: ${token}`);
        const element = this.ownerDocument.createElement(match[1]);
        const attributeText = match[2];
        const attributePattern = /([:\w-]+)(?:\s*=\s*"([^"]*)")?/g;
        let attribute;
        while ((attribute = attributePattern.exec(attributeText))) {
          element.setAttribute(attribute[1], attribute[2] === undefined ? '' : attribute[2]);
        }
        stack[stack.length - 1].appendChild(element);
        if (element.tagName !== 'IMG' && !token.endsWith('/>')) stack.push(element);
        continue;
      }
      stack[stack.length - 1].textContent += token;
    }
  }
}

class FakeDocument {
  constructor() {
    this.body = new FakeElement('body', this);
    this.activeElement = this.body;
    this.listeners = {};
  }

  createElement(tagName) {
    return new FakeElement(tagName, this);
  }

  querySelectorAll(selector) {
    return queryAll(this.body, selector);
  }

  addEventListener(type, listener) {
    if (!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(listener);
  }

  emit(type, init = {}) {
    const event = makeEvent({ target: this.body, ...init });
    for (const listener of this.listeners[type] || []) listener.call(this, event);
    return event;
  }
}

function createEnvironment(count) {
  const document = new FakeDocument();
  const triggers = [];
  for (let i = 0; i < count; i += 1) {
    const trigger = document.createElement('a');
    trigger.setAttribute('href', `big/${i}.jpg`);
    trigger.setAttribute('data-lightbox', '');
    trigger.setAttribute('data-caption', `Caption ${i}`);
    trigger.setAttribute('data-srcset', `images/${i}.jpg 600w, big/${i}.jpg 1536w`);
    const thumbnail = document.createElement('img');
    thumbnail.alt = `Alt ${i}`;
    trigger.appendChild(thumbnail);
    document.body.appendChild(trigger);
    triggers.push(trigger);
  }
  vm.runInNewContext(source, { document });
  const overlay = document.body.children.find(element => element.className === 'lightbox') || null;
  return { document, triggers, overlay };
}

function openPhoto(environment, index = 0) {
  const trigger = environment.triggers[index];
  trigger.focus();
  const event = trigger.emit('click');
  assert.equal(event.defaultPrevented, true);
  return event;
}

test('does nothing when a page has no photo links', () => {
  const environment = createEnvironment(0);
  assert.equal(environment.overlay, null);
  assert.equal(environment.document.body.children.length, 0);
});

test('opens an accessible dialog with responsive sources and inert background', () => {
  const environment = createEnvironment(3);
  const { document, triggers, overlay } = environment;
  openPhoto(environment);
  const image = overlay.querySelector('.lb-img');
  assert.equal(overlay.hidden, false);
  assert.equal(overlay.getAttribute('role'), 'dialog');
  assert.equal(overlay.getAttribute('aria-modal'), 'true');
  assert.equal(overlay.getAttribute('aria-describedby'), 'lb-caption');
  assert.equal(document.activeElement, overlay.querySelector('.lb-close'));
  assert.equal(document.body.style.overflow, 'hidden');
  assert.equal(triggers[0].hasAttribute('inert'), true);
  assert.equal(overlay.hasAttribute('inert'), false);
  assert.equal(triggers[0].getAttribute('aria-haspopup'), 'dialog');
  assert.equal(triggers[0].getAttribute('aria-controls'), overlay.id);
  assert.equal(image.src, 'big/0.jpg');
  assert.equal(image.srcset, 'images/0.jpg 600w, big/0.jpg 1536w');
  assert.equal(image.getAttribute('sizes'), '(max-width: 1000px) 88vw, 1000px');
  assert.equal(image.alt, 'Alt 0');
  assert.equal(overlay.querySelector('.lb-caption').textContent, 'Caption 0');
  assert.equal(overlay.querySelector('.lb-counter').textContent, '1 / 3');
  assert.equal(overlay.querySelector('.lb-status').textContent, 'Photo 1 sur 3 : Caption 0');
});

test('preserves modified link clicks', () => {
  const environment = createEnvironment(2);
  const event = environment.triggers[0].emit('click', { ctrlKey: true });
  assert.equal(event.defaultPrevented, false);
  assert.equal(environment.overlay.hidden, true);
  assert.equal(environment.document.body.style.overflow, undefined);
});

test('navigates with buttons and arrow keys and announces each photo', () => {
  const environment = createEnvironment(3);
  const { document, overlay } = environment;
  openPhoto(environment);
  const image = overlay.querySelector('.lb-img');
  const left = document.emit('keydown', { key: 'ArrowLeft' });
  assert.equal(left.defaultPrevented, true);
  assert.equal(image.src, 'big/2.jpg');
  assert.equal(overlay.querySelector('.lb-counter').textContent, '3 / 3');
  assert.equal(overlay.querySelector('.lb-status').textContent, 'Photo 3 sur 3 : Caption 2');
  document.emit('keydown', { key: 'ArrowRight' });
  assert.equal(image.src, 'big/0.jpg');
  overlay.querySelector('.lb-next').emit('click');
  assert.equal(image.src, 'big/1.jpg');
  overlay.querySelector('.lb-prev').emit('click');
  assert.equal(image.src, 'big/0.jpg');
});

test('escape clears the image and restores focus and background behavior', () => {
  const environment = createEnvironment(3);
  const { document, triggers, overlay } = environment;
  openPhoto(environment, 1);
  const event = document.emit('keydown', { key: 'Escape' });
  assert.equal(event.defaultPrevented, true);
  assert.equal(overlay.hidden, true);
  assert.equal(overlay.querySelector('.lb-img').src, '');
  assert.equal(overlay.querySelector('.lb-img').srcset, '');
  assert.equal(overlay.querySelector('.lb-status').textContent, '');
  assert.equal(document.body.style.overflow, '');
  assert.equal(triggers[1].hasAttribute('inert'), false);
  assert.equal(document.activeElement, triggers[1]);
});

test('traps forward and reverse tab navigation', () => {
  const environment = createEnvironment(3);
  const { document, overlay } = environment;
  openPhoto(environment);
  const close = overlay.querySelector('.lb-close');
  const next = overlay.querySelector('.lb-next');
  assert.equal(document.activeElement, close);
  const reverse = document.emit('keydown', { key: 'Tab', shiftKey: true });
  assert.equal(reverse.defaultPrevented, true);
  assert.equal(document.activeElement, next);
  const forward = document.emit('keydown', { key: 'Tab' });
  assert.equal(forward.defaultPrevented, true);
  assert.equal(document.activeElement, close);
});

test('hides unnecessary controls and ignores arrows for a single photo', () => {
  const environment = createEnvironment(1);
  const { document, overlay } = environment;
  assert.equal(overlay.querySelector('.lb-prev').hidden, true);
  assert.equal(overlay.querySelector('.lb-next').hidden, true);
  assert.equal(overlay.querySelector('.lb-counter').hidden, true);
  openPhoto(environment);
  const close = overlay.querySelector('.lb-close');
  document.emit('keydown', { key: 'Tab' });
  assert.equal(document.activeElement, close);
  const arrow = document.emit('keydown', { key: 'ArrowRight' });
  assert.equal(arrow.defaultPrevented, false);
  assert.equal(overlay.querySelector('.lb-img').src, 'big/0.jpg');
  assert.equal(overlay.querySelector('.lb-status').textContent, 'Photo 1 sur 1 : Caption 0');
});

test('closes only for clicks on the overlay itself', () => {
  const environment = createEnvironment(2);
  const { overlay } = environment;
  openPhoto(environment);
  overlay.emit('click', { target: overlay.querySelector('.lb-img') });
  assert.equal(overlay.hidden, false);
  overlay.emit('click', { target: overlay });
  assert.equal(overlay.hidden, true);
});
