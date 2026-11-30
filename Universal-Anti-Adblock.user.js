// ==UserScript==
// @name         Universal Anti-Adblock
// @namespace    local.browser.protection
// @version      1.0.0
// @description  Neutralize anti-adblock scripts and intrusive overlays
// @match        *://*/*
// @run-at       document-start
// @grant        none
// @noframes
// @updateURL    https://raw.githubusercontent.com/cyphonx/userscripts/main/Universal-Anti-Adblock.user.js
// @downloadURL  https://raw.githubusercontent.com/cyphonx/userscripts/main/Universal-Anti-Adblock.user.js
// ==/UserScript==
(() => {
    'use strict';
    const domains = ['getadmiral.com','admiral.com','admiralcdn.com','blockadblock.com','fuckadblock.com','pagefair.com','pagefair.net','antiadblock.com','adblockanalytics.com','adunblock.com'];
    const blocked = value => {
        try { const host = new URL(String(value), location.href).hostname.toLowerCase(); return domains.some(d => host === d || host.endsWith('.'+d)); } catch { return false; }
    };
    const phrases = [/ad[\s-]?block(?:er|ing)?\s+(?:detected|enabled)/i, /(?:disable|turn off|pause)\s+(?:your\s+)?ad[\s-]?block/i, /(?:using|use of)\s+an?\s+ad[\s-]?block/i, /(?:allowlist|whitelist)\s+(?:us|our|this)/i, /(?:subscribe|subscription)\s+to\s+continue\s+reading/i, /(?:unlock|continue reading)\s+(?:this|the)\s+article/i, /you(?:'ve| have)\s+reached\s+your\s+(?:free|article)/i];
    const restore = () => {
        for (const el of [document.documentElement, document.body]) {
            if (!el) continue;
            const s = getComputedStyle(el);
            if (['hidden','clip'].includes(s.overflowY)) el.style.setProperty('overflow-y','auto','important');
            if (s.position === 'fixed') for (const p of ['position','top','width']) el.style.removeProperty(p);
            if (s.pointerEvents === 'none') el.style.setProperty('pointer-events','auto','important');
        }
        document.querySelectorAll('main[inert],article[inert],#content[inert],#app[inert],main[aria-hidden="true"],article[aria-hidden="true"],#content[aria-hidden="true"],#app[aria-hidden="true"]').forEach(el => { el.removeAttribute('inert'); el.removeAttribute('aria-hidden'); });
    };
    const scan = () => {
        document.querySelectorAll('script[src]').forEach(el => { if (blocked(el.src)) el.remove(); });
        document.querySelectorAll('dialog,[role="dialog"],[aria-modal="true"],div,section,aside').forEach(el => {
            if (!el.isConnected || el.matches('main,article,#app,#content')) return;
            if (!el.matches('dialog,[role="dialog"],[aria-modal="true"]') && getComputedStyle(el).position !== 'fixed') return;
            const r = el.getBoundingClientRect();
            if (r.width < innerWidth * .25 || r.height < 80) return;
            if (phrases.some(p => p.test((el.textContent || '').replace(/\s+/g,' ').slice(0,6000)))) { el.remove(); restore(); }
        });
    };
    const fetchOriginal = window.fetch;
    if (fetchOriginal) window.fetch = function(input,...args) { return blocked(input?.url || input) ? Promise.reject(new TypeError('Blocked network request')) : fetchOriginal.call(this,input,...args); };
    const open = XMLHttpRequest.prototype.open, send = XMLHttpRequest.prototype.send, requests = new WeakSet();
    XMLHttpRequest.prototype.open = function(method,url,...args) { requests.delete(this); if (blocked(url)) requests.add(this); return open.call(this,method,url,...args); };
    XMLHttpRequest.prototype.send = function(...args) { if (requests.has(this)) { this.abort(); return; } return send.apply(this,args); };
    for (const method of ['appendChild','insertBefore']) {
        const original = Node.prototype[method];
        Node.prototype[method] = function(node,...args) { if (node instanceof HTMLScriptElement && blocked(node.src)) return node; return original.call(this,node,...args); };
    }
    const detector = { onDetected(){return this;}, onNotDetected(cb){if(typeof cb==='function') queueMicrotask(cb);return this;}, on(){return this;}, check(){return false;}, emitEvent(){return this;}, setOption(){return this;}, clearEvent(){return this;} };
    for (const name of ['blockAdBlock','fuckAdBlock']) { try { Object.defineProperty(window,name,{configurable:true,get:()=>detector,set:()=>{}}); } catch {} }
    let pending = false;
    const schedule = () => { if(pending)return; pending=true; requestAnimationFrame(()=>{pending=false;scan();}); };
    new MutationObserver(schedule).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style','open']});
    document.addEventListener('DOMContentLoaded',scan,{once:true});
    window.addEventListener('load',scan,{once:true});
    schedule();
})();