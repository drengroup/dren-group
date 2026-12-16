/* acciones.js — manejadores declarativos sin script en línea (CSP estricta, 2026-12-15).
 *
 * Antes: un atributo on-click en línea (on + click="abrir('x')"). Una CSP sin 'unsafe-inline' bloquea eso. Ahora: <button data-on-click="abrir('x')">.
 * Este archivo (script CLÁSICO, cargado en <head> antes de todo) engancha un listener REAL en el propio elemento
 * (mismo orden y misma propagación que el atributo on*= de antes) y ejecuta el texto con un INTÉRPRETE de un subconjunto
 * de JavaScript — nunca eval ni new Function (la CSP tampoco tiene 'unsafe-eval').
 *
 * Subconjunto: llamadas, miembros, índices, literales (texto, número, true/false/null/undefined, arreglos), this, event,
 * ! - + == === != !== < > <= >= && || ?: , asignación (=), «;», if (…) …, return …. Nada de function, =>, new, bucles.
 * Seguridad (un atributo inyectado no debe ser un «script»):
 *   - sólo se llaman funciones DE LA APP (no nativas: fetch, eval, open, alert… quedan fuera) o métodos nativos de una
 *     lista corta sobre DOM/evento/texto (METODOS);
 *   - nunca se asigna innerHTML/outerHTML/src/href/srcdoc/action/on*;
 *   - nombres sueltos se leen/escriben en window (igual que un on*= del navegador, que corre en el ámbito global).
 * Fallo de sintaxis o llamada no permitida = console.error('[acciones] …') y no se ejecuta nada (las pruebas lo cazan).
 */
(function () {
  'use strict';
  if (window.jrAcciones) return;
  var EVENTOS = ['click', 'dblclick', 'change', 'input', 'submit', 'reset', 'keydown', 'keyup', 'keypress', 'focus', 'blur',
    'focusin', 'focusout', 'mouseover', 'mouseout', 'mouseenter', 'mouseleave', 'mousedown', 'mouseup', 'dragstart', 'dragend',
    'dragover', 'dragleave', 'dragenter', 'drop', 'paste', 'toggle', 'load', 'error', 'scroll', 'contextmenu', 'pointerdown', 'wheel', 'close'];
  var METODOS = { stopPropagation: 1, preventDefault: 1, stopImmediatePropagation: 1, requestSubmit: 1, submit: 1, reset: 1, closest: 1,
    remove: 1, toggle: 1, add: 1, contains: 1, focus: 1, blur: 1, click: 1, select: 1, querySelector: 1, querySelectorAll: 1,
    getElementById: 1, scrollIntoView: 1, showModal: 1, close: 1, show: 1, getAttribute: 1, hasAttribute: 1, setAttribute: 1,
    removeAttribute: 1, toggleAttribute: 1, includes: 1, trim: 1, toLowerCase: 1, toUpperCase: 1, indexOf: 1, startsWith: 1,
    endsWith: 1, slice: 1, split: 1, join: 1, matches: 1, setCustomValidity: 1, reportValidity: 1, checkValidity: 1, item: 1,
    replace: 1, toString: 1, parseInt: 1, parseFloat: 1, isNaN: 1, Number: 1, String: 1, Boolean: 1 };
  var PROP_PROHIBIDA = /^(innerHTML|outerHTML|src|href|srcdoc|action|formAction|data|codebase|on.*|__proto__|constructor|prototype)$/;
  var ATTR_PROHIBIDO = /^(on|src$|href$|srcdoc$|action$|formaction$|style$)/i;

  function esNativa(f) { try { return /\{\s*\[native code\]\s*\}\s*$/.test(window.Function.prototype.toString.call(f)); } catch (e) { return true; } }

  // ── analizador léxico ──────────────────────────────────────────────────────
  function lex(src) {
    var t = [], i = 0, n = src.length;
    while (i < n) {
      var c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '"' || c === "'") {
        var q = c, s = ''; i++;
        while (i < n && src[i] !== q) {
          if (src[i] === '\\') { i++; var e = src[i]; s += e === 'n' ? '\n' : e === 't' ? '\t' : e === 'r' ? '\r' : e; i++; }
          else s += src[i++];
        }
        if (i >= n) throw new Error('texto sin cerrar');
        i++; t.push({ k: 's', v: s }); continue;
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1]))) {
        var m = /^[0-9]*\.?[0-9]+(e[+-]?[0-9]+)?/i.exec(src.slice(i)); t.push({ k: 'n', v: parseFloat(m[0]) }); i += m[0].length; continue;
      }
      if (/[A-Za-z_$]/.test(c)) { var w = /^[A-Za-z_$][\w$]*/.exec(src.slice(i))[0]; t.push({ k: 'id', v: w }); i += w.length; continue; }
      var ops = ['===', '!==', '==', '!=', '<=', '>=', '&&', '||', '?.'];
      var op = null;
      for (var j = 0; j < ops.length; j++) if (src.substr(i, ops[j].length) === ops[j]) { op = ops[j]; break; }
      if (op) { t.push({ k: 'p', v: op }); i += op.length; continue; }
      if ('()[]{}.,;:?!=<>+-*/%'.indexOf(c) >= 0) { t.push({ k: 'p', v: c }); i++; continue; }
      throw new Error('carácter no permitido «' + c + '»');
    }
    t.push({ k: 'eof' });
    return t;
  }

  // ── analizador sintáctico → árbol ─────────────────────────────────────────
  function parse(src) {
    var t = lex(src), p = 0;
    function pk(v) { var x = t[p]; return x.k === 'p' && x.v === v; }
    function eat(v) { if (!pk(v)) throw new Error('se esperaba «' + v + '»'); p++; }
    function prog() {
      var out = [];
      while (t[p].k !== 'eof') { if (pk(';')) { p++; continue; } out.push(stmt()); }
      return out;
    }
    function stmt() {
      var x = t[p];
      if (x.k === 'id' && x.v === 'if') {
        p++; eat('('); var c = expr(); eat(')'); var a = bloque(), b = null;
        if (t[p].k === 'id' && t[p].v === 'else') { p++; b = bloque(); }
        return { t: 'if', c: c, a: a, b: b };
      }
      if (x.k === 'id' && x.v === 'return') { p++; var v = (pk(';') || t[p].k === 'eof' || pk('}')) ? null : expr(); return { t: 'ret', v: v }; }
      var e = expr(); if (pk(';')) p++; return { t: 'ex', e: e };
    }
    function bloque() {
      if (pk('{')) { p++; var out = []; while (!pk('}')) { if (pk(';')) { p++; continue; } out.push(stmt()); } p++; return out; }
      return [stmt()];
    }
    function expr() { return asig(); }
    function asig() {
      var l = tern();
      if (pk('=')) { p++; var r = asig(); if (l.t !== 'id' && l.t !== 'mem') throw new Error('asignación inválida'); return { t: 'set', l: l, r: r }; }
      return l;
    }
    function tern() {
      var c = bin(0);
      if (pk('?')) { p++; var a = asig(); eat(':'); var b = asig(); return { t: '?', c: c, a: a, b: b }; }
      return c;
    }
    var NIV = [['||'], ['&&'], ['===', '!==', '==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
    function bin(n) {
      if (n >= NIV.length) return un();
      var l = bin(n + 1);
      while (t[p].k === 'p' && NIV[n].indexOf(t[p].v) >= 0) { var o = t[p++].v; l = { t: 'bin', o: o, l: l, r: bin(n + 1) }; }
      return l;
    }
    function un() {
      if (pk('!')) { p++; return { t: '!', e: un() }; }
      if (pk('-')) { p++; return { t: 'neg', e: un() }; }
      if (pk('+')) { p++; return { t: 'pos', e: un() }; }
      if (t[p].k === 'id' && t[p].v === 'typeof') { p++; return { t: 'typeof', e: un() }; }
      return post();
    }
    function post() {
      var e = prim();
      for (;;) {
        if (pk('.') || pk('?.')) {
          var opc = t[p].v === '?.'; p++;
          if (opc && pk('(')) { p++; e = { t: 'call', f: e, a: args(), opc: true }; continue; }
          var x = t[p++]; if (x.k !== 'id') throw new Error('se esperaba un nombre'); e = { t: 'mem', o: e, k: { t: 'lit', v: x.v }, opc: opc };
        } else if (pk('[')) { p++; var k = expr(); eat(']'); e = { t: 'mem', o: e, k: k }; }
        else if (pk('(')) { p++; e = { t: 'call', f: e, a: args() }; }
        else return e;
      }
    }
    function args() { var a = []; while (!pk(')')) { a.push(asig()); if (pk(',')) p++; else break; } eat(')'); return a; }
    function prim() {
      var x = t[p++];
      if (x.k === 's' || x.k === 'n') return { t: 'lit', v: x.v };
      if (x.k === 'id') {
        if (x.v === 'true') return { t: 'lit', v: true };
        if (x.v === 'false') return { t: 'lit', v: false };
        if (x.v === 'null') return { t: 'lit', v: null };
        if (x.v === 'undefined') return { t: 'lit', v: undefined };
        if (x.v === 'function' || x.v === 'new' || x.v === 'eval') throw new Error('«' + x.v + '» no permitido');
        return { t: 'id', v: x.v };
      }
      if (x.k === 'p' && x.v === '(') { var e = expr(); eat(')'); return e; }
      if (x.k === 'p' && x.v === '[') { var a = []; while (!pk(']')) { a.push(asig()); if (pk(',')) p++; else break; } eat(']'); return { t: 'arr', a: a }; }
      if (x.k === 'p' && x.v === '{') {
        var props = [];
        while (!pk('}')) { var kk = t[p++]; if (kk.k !== 'id' && kk.k !== 's') throw new Error('clave inválida'); eat(':'); props.push([kk.v, asig()]); if (pk(',')) p++; else break; }
        eat('}'); return { t: 'obj', p: props };
      }
      throw new Error('expresión inválida');
    }
    var r = prog();
    if (t[p].k !== 'eof') throw new Error('sobra texto');
    return r;
  }

  // ── evaluador ─────────────────────────────────────────────────────────────
  var RET = {};
  function ev(n, cx) {
    switch (n.t) {
      case 'lit': return n.v;
      case 'id':
        if (n.v === 'this') return cx.self;
        if (n.v === 'event') return cx.event;
        if (n.v === 'window' || n.v === 'self' || n.v === 'globalThis') return window;
        if (n.v === 'document') return document;
        if (n.v in window) return window[n.v];
        throw new window.ReferenceError(n.v + ' is not defined');
      case 'arr': return n.a.map(function (x) { return ev(x, cx); });
      case 'obj': var o = {}; n.p.forEach(function (kv) { o[kv[0]] = ev(kv[1], cx); }); return o;
      case 'mem':
        var ob = ev(n.o, cx); if (n.opc && ob == null) return undefined;
        var k = ev(n.k, cx);
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') throw new Error('propiedad no permitida');
        return ob[k];
      case 'call': return llamar(n, cx);
      case 'set': return asignar(n, cx);
      case '!': return !ev(n.e, cx);
      case 'neg': return -ev(n.e, cx);
      case 'pos': return +ev(n.e, cx);
      case 'typeof': try { return typeof ev(n.e, cx); } catch (e) { return 'undefined'; }
      case '?': return ev(n.c, cx) ? ev(n.a, cx) : ev(n.b, cx);
      case 'bin':
        if (n.o === '&&') { var a = ev(n.l, cx); return a ? ev(n.r, cx) : a; }
        if (n.o === '||') { var b = ev(n.l, cx); return b ? b : ev(n.r, cx); }
        var l = ev(n.l, cx), r = ev(n.r, cx);
        switch (n.o) {
          case '===': return l === r; case '!==': return l !== r; case '==': return l == r; case '!=': return l != r; // eslint-disable-line eqeqeq
          case '<': return l < r; case '>': return l > r; case '<=': return l <= r; case '>=': return l >= r;
          case '+': return l + r; case '-': return l - r; case '*': return l * r; case '/': return l / r; case '%': return l % r;
        }
    }
    throw new Error('nodo desconocido');
  }
  function llamar(n, cx) {
    var recv = window, f, nombre;
    if (n.f.t === 'mem') {
      recv = ev(n.f.o, cx); if (n.f.opc && recv == null) return undefined;
      nombre = String(ev(n.f.k, cx)); f = recv == null ? undefined : recv[nombre];
    } else if (n.f.t === 'id') { nombre = n.f.v; f = ev(n.f, cx); recv = window; }
    else { f = ev(n.f, cx); nombre = '(expresión)'; }
    if (n.opc && f == null) return undefined;
    if (typeof f !== 'function') throw new TypeError(nombre + ' is not a function');
    if (esNativa(f)) {
      var okRecv = recv === document || recv === window || recv instanceof Node || recv instanceof Event || recv instanceof window.DOMTokenList ||
        typeof recv === 'string' || recv instanceof NodeList || recv instanceof window.HTMLCollection;
      if (!METODOS[nombre] || !okRecv) throw new Error('llamada no permitida: ' + nombre);
      if ((nombre === 'setAttribute' || nombre === 'toggleAttribute') && ATTR_PROHIBIDO.test(String(ev(n.a[0], cx)))) throw new Error('atributo no permitido');
    }
    var args = n.a.map(function (x) { return ev(x, cx); });
    return f.apply(recv, args);
  }
  function asignar(n, cx) {
    var v = ev(n.r, cx);
    if (n.l.t === 'id') {
      if (n.l.v === 'this' || n.l.v === 'event' || n.l.v === 'window' || n.l.v === 'document') throw new Error('asignación no permitida');
      window[n.l.v] = v; return v;
    }
    var o = ev(n.l.o, cx), k = String(ev(n.l.k, cx));
    if (PROP_PROHIBIDA.test(k)) throw new Error('asignación no permitida: ' + k);
    if (o === window && !/^(__|jr|CURRENT_|[A-Z_]+$)/.test(k)) throw new Error('asignación global no permitida: ' + k);
    if (o === location && k !== 'hash') throw new Error('sólo location.hash');
    if (o === document || o === window.history) throw new Error('asignación no permitida');
    o[k] = v; return v;
  }
  function correr(prog, cx) {
    var r;
    for (var i = 0; i < prog.length; i++) {
      var s = prog[i];
      if (s.t === 'ret') return { ret: true, v: s.v ? ev(s.v, cx) : undefined };
      if (s.t === 'if') { var rr = correr(ev(s.c, cx) ? s.a : (s.b || []), cx); if (rr.ret) return rr; continue; }
      r = ev(s.e, cx);
    }
    return { ret: false, v: r };
  }

  var CACHE = Object.create(null);
  function compilar(src) {
    if (!(src in CACHE)) { try { CACHE[src] = { p: parse(src) }; } catch (e) { CACHE[src] = { err: e }; } }
    return CACHE[src];
  }

  // ── enganche: un listener REAL por elemento y tipo (orden y propagación iguales a on*=) ──────────────
  var ENG = new WeakMap();
  function manejar(tipo) {
    return function (event) {
      var src = this.getAttribute('data-on-' + tipo);
      if (src == null) return;
      var c = compilar(src);
      if (c.err) { console.error('[acciones] no se pudo leer data-on-' + tipo + '="' + src + '": ' + c.err.message); return; }
      var r;
      try { r = correr(c.p, { self: this, event: event }); }
      catch (e) { console.error('[acciones] data-on-' + tipo + '="' + src + '": ', e); return; }
      // Igual que un manejador en línea: devolver false cancela la acción por defecto.
      if (r.v === false) event.preventDefault();
    };
  }
  var FUNCS = {}; EVENTOS.forEach(function (e) { FUNCS[e] = manejar(e); });
  function enganchar(el) {
    if (!el || el.nodeType !== 1 || !el.attributes) return;
    var a = el.attributes;
    for (var i = 0; i < a.length; i++) {
      var nm = a[i].name; if (nm.lastIndexOf('data-on-', 0) !== 0) continue;
      var tipo = nm.slice(8); if (!FUNCS[tipo]) { console.error('[acciones] evento desconocido: ' + nm); continue; }
      var s = ENG.get(el); if (!s) { s = {}; ENG.set(el, s); }
      if (s[tipo]) continue;
      s[tipo] = 1; el.addEventListener(tipo, FUNCS[tipo]);
    }
  }
  var SEL = EVENTOS.map(function (e) { return '[data-on-' + e + ']'; }).join(',');
  function barrer(raiz) {
    if (!raiz) return;
    if (raiz.nodeType === 1) enganchar(raiz);
    if (raiz.querySelectorAll) { var l = raiz.querySelectorAll(SEL); for (var i = 0; i < l.length; i++) enganchar(l[i]); }
    if (raiz.nodeType === 1 && raiz.tagName === 'TEMPLATE' && raiz.content) barrer(raiz.content);
  }
  var obs = new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i];
      if (m.type === 'attributes') enganchar(m.target);
      else for (var j = 0; j < m.addedNodes.length; j++) barrer(m.addedNodes[j]);
    }
  });
  obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: EVENTOS.map(function (e) { return 'data-on-' + e; }) });
  barrer(document.documentElement);
  // Lo que se inserta y se usa en el MISMO tick (antes de que corra el observador): engancha justo a tiempo, en captura.
  EVENTOS.forEach(function (tipo) {
    window.addEventListener(tipo, function (e) {
      var n = e.target;
      while (n && n.nodeType === 1) { enganchar(n); n = n.parentNode; }
    }, true);
  });
  document.addEventListener('DOMContentLoaded', function () { barrer(document.documentElement); });

  window.jrAcciones = { parse: parse, correr: correr, barrer: barrer, version: 1 };
})();
