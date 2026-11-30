// ==UserScript==
// @name         Super Duper Mega
// @namespace    local.browser.protection
// @version      4.11.0
// @description  Modular web cleanup, navigation and reading utilities
// @match        *://*/*
// @run-at       document-start
// @require      https://cdn.jsdelivr.net/npm/@mozilla/readability@0.6.0/Readability.js
// @grant        none
// @noframes
// @updateURL    https://raw.githubusercontent.com/cyphonx/userscripts/main/Super-Duper-Mega.user.js
// @downloadURL  https://raw.githubusercontent.com/cyphonx/userscripts/main/Super-Duper-Mega.user.js
// ==/UserScript==
(() => {
    'use strict';
    const key = 'sdm.settings.v2';
    const labels = {appBanners:'App banners & prompts',scrollRecovery:'Recover scrolling after popups',ads:'Ad popovers', cookies:'Cookie notices', google:'Google sign-in prompts', promos:'Newsletter / app / promotional popups', push:'Notification prompts', scroll:'Back-button scroll restoration', inlineAds:'Inline advertising', wordpress:'WordPress layout cleanup', sticky:'Sticky headers and footers', clutter:'Share bars and related content', links:'Tracking parameters', autoplay:'Autoplay prevention', smooth:'Reduced motion', reading:'Reading layout', images:'Lazy image recovery', selection:'Text selection', external:'External links in same tab',networkAds:'Block ad requests',privacy:'Block tracking requests'};
    const defaults = Object.fromEntries(['enabled', ...Object.keys(labels)].map(k => [k,true]));
    const read = (storage,k) => { try { return JSON.parse(window[storage].getItem(k)); } catch { return null; } };
    const write = (storage,k,v) => { try { window[storage].setItem(k,JSON.stringify(v)); } catch {} };
    Object.assign(defaults,{sticky:false,clutter:false,smooth:false,reading:false,selection:false,external:false,autoplay:false});
    let settings = {...defaults,...read('localStorage',key)};
    const safely = fn => { try { fn(); } catch(e) { console.warn('[SDM]',e); } };
    const on = k => settings.enabled && settings[k];
    const hidden = new Map(), unlocked = new Map();
    const protect = el => el.matches('html,body,main,article,#app,#content,#__next,#root') || !!el.querySelector('main,article,[role="main"]');
    const marker = el => [el.id,el.getAttribute('class'),el.getAttribute('title'),el.getAttribute('aria-label'),el.getAttribute('data-ad-format')].join(' ');
    const hostMatches = (url,domains) => { try { const h = new URL(url,location.href).hostname; return domains.some(d => h===d || h.endsWith('.'+d)); } catch { return false; } };
    const adDomains = ['doubleclick.net','googlesyndication.com','googleadservices.com','adnxs.com','amazon-adsystem.com','adform.net','criteo.com','criteo.net','pubmatic.com','rubiconproject.com','openx.net','smartadserver.com','teads.tv','undertone.com','interscroller.com'];
    const trackingHosts=['scorecardresearch.com','quantserve.com','demdex.net','bluekai.com','adsrvr.org','rlcdn.com','exelator.com','tapad.com'];
    const networkAdHosts=['pagead2.googlesyndication.com','googleads.g.doubleclick.net','ad.doubleclick.net','securepubads.g.doubleclick.net','adnxs.com','aax.amazon-adsystem.com','bidder.criteo.com','ib.adnxs.com','hbopenbid.pubmatic.com'];
    function blockRequest(value) {
        const url=typeof value==='string'||value instanceof URL?String(value):value?.url;
        if(!url)return false;
        try {
            const u=new URL(url,location.href);
            if(!/^https?:$/.test(u.protocol)||u.origin===location.origin)return false;
            if(/(?:ima3|ima-sdk|videoplayer|\.m3u8|\.mpd|\.mp4)(?:[/?#.]|$)/i.test(u.pathname))return false;
            return (on('networkAds')&&hostMatches(u.href,networkAdHosts)&&!/\/(?:tag\/js\/gpt\.js|gpt\/pubads_impl[^/]*\.js)(?:$|\?)/i.test(u.pathname))||(on('privacy')&&hostMatches(u.href,trackingHosts));
        }catch{return false;}
    }
    safely(()=>{const original=window.fetch;window.fetch=function(input,...args){if(blockRequest(input))return Promise.resolve(new Response(null,{status:204}));return original.call(this,input,...args);};});
    safely(()=>{const original=navigator.sendBeacon;navigator.sendBeacon=function(url,...args){return blockRequest(url)?true:original.call(this,url,...args);};});
    const adMarker = /(?:^|[\s_-])(?:gpt[-_]?interstitial|outofpage|ad[-_]?interstitial|interstitial[-_]?ad|ad[-_]?overlay|ad[-_]?takeover|ad[-_]?popover|ad[-_]?modal|ad[-_]?vignette|google[-_]?ads[-_]?iframe|google[-_]?vignette|adchoices|advertisement)(?:$|[\s_:-]|\d)/i;
    const cookieMarker = /onetrust-banner-sdk|onetrust-pc-sdk|cookiebot|cybotcookiebotdialog|didomi-notice|didomi-popup|qc-cmp2|usercentrics|cookie[-_ ]?(?:banner|notice|consent|popup|modal)|consent[-_ ]?(?:banner|modal|dialog)|truste-consent|osano-cm/i;
    const googleMarker = /credential_picker_container|credential_picker_iframe|google[-_ ]?one[-_ ]?tap|gsi[-_ ]?prompt/i;
    const modal = el => el.matches('dialog,[role="dialog"],[aria-modal="true"], [popover]') || getComputedStyle(el).position==='fixed';
    const visible = el => { const r=el.getBoundingClientRect(); return r.width>0 && r.height>0 && getComputedStyle(el).visibility!=='hidden'; };
    const covers = el => { const r=el.getBoundingClientRect(); return Math.max(0,Math.min(r.right,innerWidth)-Math.max(r.left,0))>=innerWidth*.65 && Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0))>=innerHeight*.55; };
    function hide(el,kind) {
        if (!el || el.id==='sdm-control' || el.contains(document.getElementById('sdm-control')) || protect(el) || ((kind==='ads'||kind==='inlineAds')&&el.querySelector('video,audio,[class*="player" i]')) || hidden.has(el) || el.closest('#sdm-control')) return;
        const wasModal=el.matches('dialog[open]')&&typeof el.close==='function'; if(wasModal) safely(()=>el.close());
        hidden.set(el,{kind,wasModal,value:el.style.getPropertyValue('display'),priority:el.style.getPropertyPriority('display')});
        el.style.setProperty('display','none','important');
    }
    function unlock() {
        for (const el of [document.documentElement,document.body]) {
            if (!el) continue;
            const s=getComputedStyle(el);
            for (const [p,v] of [['overflow-y',['hidden','clip'].includes(s.overflowY)?'auto':null],['pointer-events',s.pointerEvents==='none'?'auto':null],['position',s.position==='fixed'?'static':null]]) {
                if (!v) continue;
                if (!unlocked.has(el)) unlocked.set(el,new Map());
                const m=unlocked.get(el); if (!m.has(p)) m.set(p,[el.style.getPropertyValue(p),el.style.getPropertyPriority(p)]);
                el.style.setProperty(p,v,'important');
            }
        }
    }
    function restore() {
        for (const [el,s] of hidden) if (!el.isConnected || !on(s.kind)) { if(el.isConnected) { if(s.value) el.style.setProperty('display',s.value,s.priority); else el.style.removeProperty('display'); if(s.wasModal&&!el.open)safely(()=>el.showModal()); } hidden.delete(el); }
        if (!on('scrollRecovery') && ![...hidden.values()].some(s=>['ads','cookies','google','promos','appBanners'].includes(s.kind)) && Date.now()-dismissedAt>=2500) { for(const [el,m] of unlocked) for(const [p,[v,priority]] of m) { if(v) el.style.setProperty(p,v,priority); else el.style.removeProperty(p); } unlocked.clear(); }
    }
    function targetFor(el,large=false) {
        let target=null;
        for(let n=el;n && n!==document.body && n!==document.documentElement;n=n.parentElement) {
            if(protect(n)) break;
            if(visible(n) && (!large || covers(n)) && (modal(n) || (n===el && n.matches('iframe') && getComputedStyle(n).position==='absolute'))) target=n;
        }
        return target;
    }
    // In-flow scroll-through ads are not fixed-position interstitials.
    const scrollAdMarker = /interscroller|inter[-_ ]?scroller|scroll[-_ ]?(?:to[-_ ]?continue|through[-_ ]?ad|reveal[-_ ]?ad)|ad[-_ ]?(?:scroll|reveal|parallax)|(?:teads|undertone)[-_ ]?(?:ad|slot|container)/i;
    const scrollCue = /^scroll\s+to\s+continue(?:\s+reading)?[.!]?$/i;
    function collapseAdChoices() {
        if(!on('inlineAds'))return;
        const roots=[document];
        for(let i=0;i<roots.length;i++){
            const root=roots[i];
            for(const el of root.querySelectorAll('*'))if(el.shadowRoot&&el.id!=='sdm-control')roots.push(el.shadowRoot);
            for(const el of root.querySelectorAll('a[href*="aboutads.info"],a[href*="youradchoices.com"],a[href*="adchoices"],[aria-label*="AdChoices" i],[title*="AdChoices" i],img[alt*="AdChoices" i],iframe[src*="safeframe"],iframe[src*="doubleclick.net"]')){
                let target=null;
                for(let n=el,depth=0;n&&depth<7&&!protect(n);n=n.parentElement||n.getRootNode().host,depth++){
                    if(n.matches('video,audio')||n.querySelector('video,audio,[class*="player" i]'))break;
                    if([...n.querySelectorAll('p,h1,h2,h3,blockquote')].some(p=>p.textContent.trim().length>60))break;
                    const r=n.getBoundingClientRect();
                    const evidence=adMarker.test(marker(n))||scrollAdMarker.test(marker(n))||n.matches('[data-ad-slot],[data-ad-unit],.ad-container,.ad-slot,[id^="div-gpt-ad"]');
                    if(evidence||(r.width>=120&&r.height>=50&&n.querySelector('iframe,img')&&n.textContent.trim().length<100))target=n;
                    if(r.height>innerHeight*1.5&&!evidence)break;
                }
                if(target)hide(target,'inlineAds');
            }
        }
    }
    function collapseScrollAds() {
        if (!on('inlineAds')) return;
        const candidates = new Set();
        for (const el of document.querySelectorAll('[id],[class],[data-ad-format],iframe')) {
            if (scrollAdMarker.test(marker(el)) || (el.matches('iframe') && hostMatches(el.getAttribute('src')||'',adDomains))) candidates.add(el);
        }
        for (const el of document.querySelectorAll('div,span,p,small,footer,figcaption')) {
            if (el.childElementCount > 2 || !scrollCue.test((el.textContent||'').trim())) continue;
            if (!el.closest('#sdm-control')) candidates.add(el);
        }
        for (const el of candidates) {
            if (!el.isConnected || protect(el)) continue;
            let target = null;
            const cue = scrollCue.test((el.textContent||'').trim());
            for (let n=el, depth=0; n && depth<7 && !protect(n); n=n.parentElement,depth++) {
                if (n.matches('p,h1,h2,h3,figure') && n!==el) break;
                const text=(n.textContent||'').replace(/\s+/g,' ').trim();
                const hasArticleText=[...n.querySelectorAll('p,h1,h2,h3,blockquote')].some(p=>!scrollCue.test((p.textContent||'').trim())&&(p.textContent||'').trim().length>60);
                if (hasArticleText || text.length>350 || n.querySelector('video,audio,[class*="player" i]')) break;
                const evidence=scrollAdMarker.test(marker(n)) || adMarker.test(marker(n)) || n.matches('[data-ad-slot],[data-ad-unit],[data-ad-format],.ad-container,.ad-slot,[id^="div-gpt-ad"]');
                const r=n.getBoundingClientRect();
                const creative=n.querySelector('iframe,img,video,ins.adsbygoogle,[data-ad-slot],[id^="div-gpt-ad"]');
                if (evidence || (cue && creative && r.height>=innerHeight*.35 && r.width>=innerWidth*.5)) target=n;
                else if (target && r.height>=innerHeight*.35 && n.children.length<=2 && [...n.children].every(c=>c.contains(target)||scrollCue.test((c.textContent||'').trim()))) target=n;
            }
            if (target) hide(target,'inlineAds');
        }
    }
    const appMeta=new Map();
    const appSelector='meta[name="apple-itunes-app" i],meta[name="google-play-app" i]';
    const appBannerSelector='smart-app-banner,app-banner,shreddit-app-banner,shreddit-async-loader[bundlename*="app-banner" i],[id*="smartbanner" i],[class*="smartbanner" i],[id*="smart-banner" i],[class*="smart-banner" i],[id*="app-banner" i],[class*="app-banner" i],[data-testid*="app-banner" i],[id*="app-install-banner" i],[class*="app-install-banner" i],[id*="open-in-app" i],[class*="open-in-app" i]';
    const appPhrase=/\b(?:open in (?:the |our )?(?:[\w.-]+ )?app|(?:download|get|install|use) (?:the |our )?(?:[\w.-]+ )?app|continue in (?:the |our )?app)\b/i;
    function suppressAppMeta(){
        if(!on('appBanners')){
            for(const [el,[name,content]] of appMeta)if(el.isConnected&&!el.hasAttribute('name')){if(content!==null)el.setAttribute('content',content);el.setAttribute('name',name);}
            appMeta.clear();return;
        }
        for(const el of document.querySelectorAll(appSelector)){appMeta.set(el,[el.getAttribute('name'),el.getAttribute('content')]);el.removeAttribute('name');el.removeAttribute('content');}
    }
    function suppressAppBanners(){
        suppressAppMeta();
        if(!on('appBanners'))return;
        const roots=[document];
        for(let i=0;i<roots.length;i++){
            const root=roots[i];
            for(const el of root.querySelectorAll('*'))if(el.shadowRoot&&el.id!=='sdm-control')roots.push(el.shadowRoot);
            for(const el of root.querySelectorAll(appBannerSelector))if(!protect(el))hide(el,'appBanners');
            for(const el of root.querySelectorAll('a,button,[role="button"]')){
                const label=(el.innerText||el.getAttribute('aria-label')||'').trim();
                const href=el.getAttribute('href')||'';
                if(!appPhrase.test(label)&&!(/^(?:open|get|install|download)$/i.test(label)&&/apps\.apple\.com|itunes\.apple\.com|play\.google\.com|^intent:|^reddit:/i.test(href)))continue;
                let target=el;
                for(let n=el.parentElement,d=0;n&&d<5&&!protect(n);n=n.parentElement,d++){
                    const t=(n.innerText||'').trim(),rect=n.getBoundingClientRect();
                    if(t.length>240||n.querySelector('article,main,video,form,h1')||rect.height>Math.max(250,innerHeight*.45))break;
                    if(n.matches(appBannerSelector)||appPhrase.test(t)||(/apps\.apple\.com|play\.google\.com|itunes\.apple\.com/i.test(href)&&n.querySelector('img,svg')))target=n;
                }
                hide(target,'appBanners');
            }
        }
    }
    safely(suppressAppMeta);
    safely(()=>new MutationObserver(()=>safely(suppressAppMeta)).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['name','content']}));
    let readerSnapshot=null,readerURL=location.href,readerPending=false;
    function captureReader(){
        if(readerURL!==location.href){readerURL=location.href;readerSnapshot=null;}
        if(typeof Readability!=='function'||!document.body)return;
        const clone=document.cloneNode(true);
        clone.querySelectorAll('#sdm-control,script,style,noscript').forEach(e=>e.remove());
        const candidate=new Readability(clone).parse();
        if(candidate&&candidate.textContent.trim().length>(readerSnapshot?.textContent.trim().length||0))readerSnapshot=candidate;
    }
    function scheduleReader(){
        if(readerPending)return;
        readerPending=true;
        setTimeout(()=>{readerPending=false;safely(captureReader);},80);
    }
    safely(()=>new MutationObserver(scheduleReader).observe(document,{childList:true,subtree:true,characterData:true}));
    document.addEventListener('DOMContentLoaded',()=>safely(captureReader),{once:true});
    for(const delay of [0,100,250,500,1000,2000,4000])setTimeout(()=>safely(captureReader),delay);
    function openReader(){
        if(typeof Readability!=='function'){alert('Reader engine unavailable. Reinstall the userscript.');return;}
        safely(captureReader);
        const article=readerSnapshot;
        if(!article||!article.textContent.trim()){alert('No readable article found.');return;}
        const host=document.createElement('div');
        host.style.cssText='position:fixed!important;inset:0!important;z-index:2147483647!important;background:#fff!important;display:block!important;';
        const root=host.attachShadow({mode:'open'});
        const style=document.createElement('style');
        style.textContent=':host{color-scheme:light}section{height:100%;overflow:auto;overscroll-behavior:contain;background:#fff;color:#202124;font:19px/1.65 Georgia,serif}main{max-width:720px;margin:auto;padding:24px 20px 100px}h1{font-size:32px;line-height:1.2}img{max-width:100%;height:auto}a{color:#245e99}button{position:sticky;top:8px;float:right;margin:8px 12px;padding:10px;border:1px solid #aaa;border-radius:8px;background:white;color:black;font:15px system-ui}';
        const section=document.createElement('section'),main=document.createElement('main'),close=document.createElement('button'),title=document.createElement('h1');
        close.textContent='Close reader';close.onclick=()=>host.remove();title.textContent=article.title||document.title;
        main.append(title);
        const parsed=new DOMParser().parseFromString(article.content,'text/html');
        parsed.querySelectorAll('script,iframe,object,embed,form,style,link,meta,svg,math,video,audio').forEach(e=>e.remove());
        for(const e of parsed.body.querySelectorAll('*'))for(const a of [...e.attributes]){
            if(!['href','src','alt','title','width','height','colspan','rowspan'].includes(a.name)){e.removeAttribute(a.name);continue;}
            if(['href','src'].includes(a.name)){try{const u=new URL(a.value,location.href);if(!/^https?:$/.test(u.protocol))e.removeAttribute(a.name);else e.setAttribute(a.name,u.href);}catch{e.removeAttribute(a.name);}}
        }
        while(parsed.body.firstChild)main.append(document.importNode(parsed.body.firstChild,true)),parsed.body.firstChild.remove();
        section.append(close,main);root.append(style,section);document.documentElement.append(host);
    }
    const dismissedPromos=new WeakSet();
    let dismissedAt=0;
    function dismissWelcomeOffer(){
        if(!on('promos')||!hostMatches(location.href,['nytimes.com']))return;
        for(const b of document.querySelectorAll('button,[role="button"]')){
            if(!visible(b)||dismissedPromos.has(b))continue;
            const label=[b.getAttribute('aria-label'),b.getAttribute('title'),b.getAttribute('data-testid'),b.textContent].filter(Boolean).join(' ').trim();
            if(!/close|dismiss|^(?:×|✕|✖|x)$/i.test(label))continue;
            for(let p=b.parentElement,d=0;p&&d<10&&!protect(p);p=p.parentElement,d++){
                const t=(p.innerText||'').trim();
                if(t.length>3500)break;
                if(!/welcome offer/i.test(t)||!/unlimited access|welcome to the new york times/i.test(t))continue;
                if(!covers(p)&&!modal(p))continue;
                dismissedPromos.add(b);dismissedAt=Date.now();b.click();break;
            }
        }
    }
    function recoverOrphanedScroll(){
        if(!on('scrollRecovery')||!document.body)return;
        const root=document.documentElement,body=document.body;
        const locked=[root,body].some(e=>{const c=getComputedStyle(e);return /^(hidden|clip)$/.test(c.overflowY)||c.position==='fixed';});
        if(!locked)return;
        const article=document.querySelector('article,[itemprop="articleBody"]');
        if(!article||article.scrollHeight<innerHeight)return;
        const blockers=[...document.querySelectorAll('dialog[open],[role="dialog"],[aria-modal="true"],[class*="paywall" i],[id*="paywall" i],[class*="overlay" i],[class*="modal" i]')];
        if(blockers.some(e=>visible(e)&&!hidden.has(e)&&(modal(e)||covers(e))))return;
        if(/only (?:available )?to subscribers|subscription required|subscribe to (?:continue|read)|unlock (?:this|the) article/i.test(body.innerText.slice(-5000)))return;
        unlock();
    }
    function cleanupResiduals(){
        safely(dismissWelcomeOffer);
        safely(recoverOrphanedScroll);
        if(on('inlineAds')){
            const selector='[data-ad-slot],[data-ad-unit],[data-ad-format],[data-testid*="ad-container" i],[data-testid*="ad-wrapper" i],[class*="ad-placeholder" i],[class*="ad-wrapper" i],[class*="ad__wrapper" i],[class*="ad-container" i],[class*="advertisement" i],[id^="div-gpt-ad"],[id*="ad-placeholder" i]';
            for(const el of document.querySelectorAll(selector)){
                if(protect(el)||el.querySelector('video,audio,article,main,h1,h2,h3,form,[class*="player" i]'))continue;
                const t=el.textContent.trim();
                if(t&&!/^(?:advertisement|advertising|sponsored|ad|scroll to continue)[\s.]*$/i.test(t))continue;
                const content=[...el.querySelectorAll('img,iframe,canvas,svg')].some(n=>visible(n)&&!hidden.has(n));
                if(!content)hide(el,'inlineAds');
            }
        }
        if(on('promos')){
            for(const el of document.querySelectorAll('dialog,[role="dialog"],[aria-modal="true"],[class*="modal" i],[class*="overlay" i],[class*="offer" i],[class*="interstitial" i]')){
                if(protect(el)||!visible(el)||dismissedPromos.has(el)||!modal(el)&&!covers(el))continue;
                const t=(el.innerText||'').slice(0,2400);
                if(/only (?:available )?to subscribers|subscriber.only|subscription required|subscribe to (?:continue|read)|unlock (?:this|the) article/i.test(t))continue;
                if(!/welcome offer|special offer|unlimited access|subscription offer|subscribe and save|newsletter|sign up for/i.test(t))continue;
                const close=[...el.querySelectorAll('button,[role="button"]')].find(b=>visible(b)&&/^(?:close(?: (?:dialog|offer|modal|promotion))?|dismiss|no thanks|not now|×|✕|✖|x)$/i.test((b.getAttribute('aria-label')||b.getAttribute('title')||b.innerText||'').trim()));
                if(close){dismissedPromos.add(el);dismissedAt=Date.now();close.click();}
            }
        }
        const removed=[...hidden].filter(([el,v])=>el.isConnected&&on(v.kind)&&['ads','cookies','google','promos','appBanners','inlineAds'].includes(v.kind));
        for(const [el,v] of removed){
            for(let p=el.parentElement,d=0;p&&d<3&&!protect(p);p=p.parentElement,d++){
                if(!/ad[-_ ]?(?:wrapper|container|slot|placeholder)|advertisement|backdrop|overlay|interstitial/i.test(marker(p)))break;
                if(p.querySelector('video,audio,article,main,h1,h2,h3,form'))break;
                if([...p.children].every(c=>!visible(c)||hidden.has(c))&&(!p.innerText.trim()||/^(advertisement|advertising|ad)$/i.test(p.innerText.trim())))hide(p,v.kind);
            }
        }
        if(Date.now()-dismissedAt<2500||removed.some(([,v])=>['ads','cookies','google','promos','appBanners'].includes(v.kind))){
            const active=[...document.querySelectorAll('dialog[open],[role="dialog"],[aria-modal="true"],[class*="paywall" i]')].some(e=>visible(e)&&!hidden.has(e));
            if(!active)unlock();
        }
    }
    function scan() {
        restore(); safely(applyCosmetic); safely(suppressAppBanners); if(!settings.enabled) { applyTools(); return; } safely(collapseScrollAds); safely(collapseAdChoices); applyTools(); safely(cleanupResiduals);
        for(const el of document.querySelectorAll('iframe,[id],[class],[style*="fixed"],[data-ad-format],[role="dialog"],dialog,[aria-modal="true"],[popover]')) {
            if(hidden.has(el)){if(on(hidden.get(el).kind)&&el.style.getPropertyValue('display')!=='none')el.style.setProperty('display','none','important');continue;} if(el.closest('#sdm-control')) continue;
            const m=marker(el), frame=el.matches('iframe'), src=el.getAttribute('src')||'';
            const candidate=frame||adMarker.test(m)||cookieMarker.test(m)||googleMarker.test(m)||el.matches('dialog,[role="dialog"],[aria-modal="true"],[popover]')||/popup|modal|overlay|banner|sticky|newsletter|notification|interstitial/i.test(m);
            if(!candidate && !el.matches('[style*="fixed"]')) continue;
            if(!visible(el)) continue;
            if(on('ads') && (adMarker.test(m)||(frame&&adDomains.length&&hostMatches(src,adDomains)))) { const t=targetFor(el,true); if(t) hide(t,'ads'); }
            if(on('google') && (googleMarker.test(m)||(frame&&hostMatches(src,['accounts.google.com'])&&/\/gsi\/(?:iframe|prompt)/i.test(src)))) { const t=targetFor(el)|| (googleMarker.test(m)?el:null); if(t) hide(t,'google'); }
            if(on('cookies') && cookieMarker.test(m)) {
                const t=targetFor(el)||(!protect(el)&&/banner|notice|dialog|popup|modal/i.test(m)?el:null);
                if(t) {
                    const known=t.querySelector('#onetrust-reject-all-handler,#CybotCookiebotDialogBodyButtonDecline,[data-testid="uc-deny-all-button"],.didomi-continue-without-agreeing'); const reject=(known&&visible(known)?known:null)||[...t.querySelectorAll('button,[role="button"],input[type="button"]')].find(b=>visible(b)&&/^(reject all(?: cookies)?|decline all|deny all|only necessary(?: cookies)?|necessary only|use necessary cookies only|continue without accepting|refuse all|reject non-essential(?: cookies)?|reject optional(?: cookies)?|decline|no thanks|essential cookies only)$/i.test((b.innerText||b.value||b.getAttribute('aria-label')||'').trim()));
                    if(reject&&!reject.dataset.sdmClicked) { reject.dataset.sdmClicked='1'; reject.click(); }
                    else hide(t,'cookies');
                }
            }
            if(!modal(el)||protect(el)) continue;
            const t=(el.innerText||'').replace(/\s+/g,' ').slice(0,1600);
            if(on('cookies') && /\b(?:cookies|cookie consent)\b/i.test(t)&&/\b(?:accept all|reject all|cookie preferences|manage consent)\b/i.test(t)) { const b=[...el.querySelectorAll('button,[role="button"]')].find(b=>visible(b)&&/^(reject all(?: cookies)?|decline all|only necessary(?: cookies)?|continue without accepting)$/i.test((b.innerText||b.getAttribute('aria-label')||'').trim())); if(b&&!b.dataset.sdmClicked){b.dataset.sdmClicked='1';b.click();}else hide(el,'cookies'); }
            else if(on('promos') && /subscribe to (?:our|the) newsletter|sign up for (?:our|the) newsletter|download (?:our|the) app|open in (?:our|the) app|enable notifications|turn on notifications|allow notifications|never miss (?:an update|a story)|get \d+% off/i.test(t) && !el.querySelector('input[type="password"]')) hide(el,'promos');
        }
        if([...hidden.values()].some(s=>['ads','cookies','google','promos'].includes(s.kind))) {
            for(const [el,s] of [...hidden]) { const p=el.parentElement; if(p&&!protect(p)&&covers(p)&&getComputedStyle(p).position==='fixed'&&[...p.children].every(c=>hidden.has(c)||!visible(c))&&!p.textContent.trim()) hide(p,s.kind); }
            if(![...document.querySelectorAll('dialog[open],[aria-modal="true"]')].some(e=>!hidden.has(e)&&visible(e))) unlock();
        }
    }

    const cssRules = {
        inlineAds: 'ins.adsbygoogle,iframe[id^="google_ads_iframe"],:is([data-ad-slot],[data-ad-unit],.ad-container,.advertisement,.ad-slot,[data-ad-client],div[id^="div-gpt-ad"]):not(:has(video,audio,[class*="player" i])){display:none!important}',
        wordpress: '.wp-block-post-comments-form:empty,.widget:empty,.wp-block-social-links:empty,.wp-block-spacer:empty{display:none!important} .wp-block-post-content img,.entry-content img{max-width:100%;height:auto} .wp-block-post-content,.entry-content{overflow-wrap:break-word;min-width:0}',
        sticky: '[class*="sticky-header"],[class*="sticky-footer"],[class*="fixed-header"],[class*="fixed-footer"]{position:relative!important;top:auto!important;bottom:auto!important}',
        clutter: '.sharedaddy,.jp-relatedposts,.addtoany_share_save_container,.a2a_floating_style,.sharethis-sticky-share-buttons,.wp-block-post-navigation-link{display:none!important}',
        smooth: '*,*::before,*::after{animation-duration:.001s!important;transition-duration:.001s!important;scroll-behavior:auto!important}',
        reading: 'article .entry-content,article .wp-block-post-content,article .post-content{max-width:76ch!important;margin-inline:auto!important;line-height:1.7!important;overflow-wrap:anywhere}article img{max-width:100%!important;height:auto!important}',
        selection: 'article,article *{user-select:text!important;-webkit-user-select:text!important}'
    };
    let toolStyle;
    const wp=()=>!!document.querySelector('meta[name="generator"][content*="WordPress" i],link[href*="/wp-content/"],body.wp-site-blocks,.wp-site-blocks,.wp-block-post-content');
    const tracking=/^(utm_.+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|twclid|ttclid|_hsenc|_hsmi|vero_id|oly_anon_id|oly_enc_id)$/i;
    function cleanURL(value){try{const u=new URL(value,location.href);if(!/^https?:$/.test(u.protocol)||[...u.searchParams.keys()].some(k=>/signature|^sig$|^token$|^code$|^state$|^x-amz-/i.test(k)))return value;let changed=false;for(const k of [...u.searchParams.keys()])if(tracking.test(k)){u.searchParams.delete(k);changed=true;}return changed?u.href:value;}catch{return value;}}
    const changedLinks=new Map();
    function applyTools(){
        if(!document.documentElement)return;
        if(!toolStyle || !toolStyle.isConnected){toolStyle=document.createElement('style');toolStyle.id='sdm-tools';document.documentElement.append(toolStyle);}
        const css=Object.entries(cssRules).filter(([k])=>on(k)&&(k!=='wordpress'||wp())).map(([,v])=>v).join('\n');
        if(toolStyle.textContent!==css)toolStyle.textContent=css;
        for(const [a,v] of changedLinks){if(!a.isConnected||!on('links')){if(a.isConnected&&a.getAttribute('href')===v.cleaned)a.setAttribute('href',v.original);changedLinks.delete(a);}}
        if(on('links'))for(const a of document.querySelectorAll('a[href*="?"]')){const original=a.getAttribute('href'),cleaned=cleanURL(original);if(cleaned!==original){if(!changedLinks.has(a)||changedLinks.get(a).cleaned!==original)changedLinks.set(a,{original,cleaned});a.setAttribute('href',cleaned);}}
        if(on('images'))for(const img of document.querySelectorAll('img[data-src],img[data-lazy-src],img[data-original]')){if(img.complete&&img.naturalWidth>1)continue;const src=img.dataset.src||img.dataset.lazySrc||img.dataset.original;if(src&&/^(https?:|\/)/i.test(src)&&(!img.getAttribute('src')||/^data:image/i.test(img.getAttribute('src')))){img.src=src;}}
    }
    const interacted=new WeakSet();
    document.addEventListener('pointerdown',e=>{if(!e.isTrusted)return;const media=e.target.closest?.('video,audio');if(media)interacted.add(media);},true);
    document.addEventListener('play',e=>{const m=e.target;if(on('autoplay')&&m instanceof HTMLMediaElement&&!interacted.has(m)&&!navigator.userActivation?.isActive&&(m.autoplay||m.muted)){m.pause();}},true);
    document.addEventListener('click',e=>{if(!on('external')||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const a=e.target.closest?.('a[target="_blank"][href]');if(a&&!a.hasAttribute('download')&&/^https?:/.test(a.href)){e.preventDefault();location.assign(a.href);}},false);

    // Suppress script-triggered notification permission requests without changing browser permissions.
    try { const original=Notification.requestPermission; Notification.requestPermission=function(callback) { if(!on('push')||Notification.permission==='granted'||navigator.userActivation?.isActive) return original.apply(this,arguments); if(typeof callback==='function') queueMicrotask(()=>callback('denied')); return Promise.resolve('denied'); }; } catch {}
    safely(menu);
    // Store positions per history entry, not merely per URL.
    const scrollKey='sdm.scroll.v2';
    let positions=read('sessionStorage',scrollKey)||{}, entry;
    const getEntry=()=>history.state && typeof history.state==='object' && history.state.__sdmEntry;
    const ensureEntry=()=>{ let id=getEntry(); if(!id) { id=Date.now().toString(36)+Math.random().toString(36).slice(2); try { if(history.state===null || (typeof history.state==='object'&&!Array.isArray(history.state))) history.replaceState({...history.state,__sdmEntry:id},''); else id=location.href; } catch { id=location.href; } } return id; };
    entry=ensureEntry(); let restoring=false, generation=0, saveTimer;
    function save(){ if(!on('scroll')||restoring)return; positions[entry]=[scrollX,scrollY]; const keys=Object.keys(positions); if(keys.length>150) delete positions[keys[0]]; write('sessionStorage',scrollKey,positions); }
    function recover(){ if(!on('scroll')||!positions[entry])return; const [x,y]=positions[entry]; const token=++generation; restoring=true; let tries=0; const attempt=()=>{ if(token!==generation)return; if(!on('scroll')){restoring=false;return;} window.scrollTo(x,y); if(++tries<12 && Math.abs(scrollY-y)>2) setTimeout(attempt,150); else restoring=false; }; requestAnimationFrame(attempt); }
    for(const method of ['pushState','replaceState']) { const original=history[method]; safely(()=>{history[method]=function(state,...args){ if(method==='pushState'){clearTimeout(saveTimer);save();} const old=entry; if(state===null||(typeof state==='object'&&!Array.isArray(state))) { state={...state,__sdmEntry:method==='pushState'?Date.now().toString(36)+Math.random().toString(36).slice(2):old}; } const result=original.call(this,state,...args); entry=getEntry()||location.href; return result; }; }); }
    addEventListener('scroll',()=>{ if(restoring)return; clearTimeout(saveTimer); saveTimer=setTimeout(save,120); },{passive:true});
    addEventListener('pagehide',save); addEventListener('popstate',()=>{ clearTimeout(saveTimer); generation++;restoring=false;entry=getEntry()||location.href; recover(); });
    addEventListener('pageshow',e=>{ if(e.persisted||performance.getEntriesByType('navigation')[0]?.type==='back_forward') recover(); });
    for(const event of ['touchstart','wheel','pointerdown','keydown']) addEventListener(event,()=>{if(restoring){generation++;restoring=false;}},{passive:true});
    let pending=false;
    function schedule(){ if(pending)return; pending=true; setTimeout(()=>{pending=false;safely(menu);safely(scan);},100); }
    new MutationObserver(schedule).observe(document,{childList:true,subtree:true,attributes:true,characterData:true,attributeFilter:['class','style','open','src','id','title','aria-label','aria-modal','data-ad-format','href','data-ad-slot','data-ad-unit']});
    const cosmeticKey='sdm.cosmetic.v1';
    let cosmeticRules=read('localStorage',cosmeticKey)||[];
    if(!Array.isArray(cosmeticRules))cosmeticRules=[];
    let cosmeticStyle,pickerStop;
    function applyCosmetic(){
        if(!document.documentElement)return;
        if(!cosmeticStyle||!cosmeticStyle.isConnected){
            cosmeticStyle=document.createElement('style');
            document.documentElement.append(cosmeticStyle);
        }
        const css=settings.enabled?cosmeticRules.filter(x=>typeof x==='string').map(x=>x+'{display:none!important}').join('\n'):'';
        if(cosmeticStyle.textContent!==css)cosmeticStyle.textContent=css;
    }
    function pickElement(){
        if(pickerStop){pickerStop();return;}
        const host=document.createElement('div');
        host.style.cssText='position:fixed;inset:0;z-index:2147483647;pointer-events:none';
        const shadow=host.attachShadow({mode:'open'});
        const outline=document.createElement('div'),bar=document.createElement('div');
        outline.style.cssText='position:fixed;border:2px solid #438cff;background:#438cff22;pointer-events:none;box-sizing:border-box';
        bar.style.cssText='position:fixed;top:12px;left:12px;right:12px;background:#222;color:white;padding:12px;border-radius:10px;font:14px system-ui;pointer-events:auto';
        const msg=document.createElement('span'),parent=document.createElement('button'),confirm=document.createElement('button'),cancel=document.createElement('button');
        msg.textContent='Tap an element to select it. ';parent.textContent='Parent';confirm.textContent='Hide';cancel.textContent='Cancel';
        confirm.disabled=true;parent.disabled=true;bar.append(msg,parent,confirm,cancel);shadow.append(outline,bar);document.documentElement.append(host);
        let selected=null;
        const allowed=e=>e instanceof Element&&!e.closest('#sdm-control')&&!e.matches('html,body,main,article')&&!e.querySelector('main,article');
        function select(e){if(!allowed(e))return;selected=e;const b=e.getBoundingClientRect();Object.assign(outline.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px'});msg.textContent=e.localName+(e.id?' #'+e.id:'')+' ';confirm.disabled=false;parent.disabled=!allowed(e.parentElement);}
        function click(e){if(e.composedPath().includes(host))return;e.preventDefault();e.stopImmediatePropagation();select(e.target);}
        function stop(){document.removeEventListener('click',click,true);host.remove();pickerStop=null;}
        pickerStop=stop;document.addEventListener('click',click,true);
        parent.onclick=()=>select(selected?.parentElement);cancel.onclick=stop;
        confirm.onclick=()=>{if(!allowed(selected))return;const parts=[];for(let e=selected;e&&e!==document.body;e=e.parentElement){if(e.id&&document.querySelectorAll('#'+CSS.escape(e.id)).length===1){parts.unshift('#'+CSS.escape(e.id));break;}const siblings=[...e.parentElement.children].filter(x=>x.localName===e.localName);parts.unshift(CSS.escape(e.localName)+':nth-of-type('+(siblings.indexOf(e)+1)+')');}const selector=parts.join(' > ');if(selector&&!cosmeticRules.includes(selector)){cosmeticRules.push(selector);write('localStorage',cosmeticKey,cosmeticRules);}stop();applyCosmetic();};
    }
    function menu(){
        if(!document.documentElement)return; const existing=document.getElementById('sdm-control'); if(existing&&existing.shadowRoot&&existing.dataset.sdmVersion==='4.11.0'){if(existing.parentNode!==document.documentElement)document.documentElement.append(existing);existing.style.setProperty('display','block','important');existing.style.setProperty('visibility','visible','important');existing.style.setProperty('opacity','1','important');return;} if(existing)existing.remove();
        const host=document.createElement('div'); host.id='sdm-control'; host.dataset.sdmVersion='4.11.0'; host.style.cssText='all:initial!important;position:fixed!important;right:10px!important;bottom:calc(10px + env(safe-area-inset-bottom, 0px))!important;z-index:2147483647!important;display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;width:36px!important;height:36px!important;';
        const root=host.attachShadow({mode:'open'});
        root.innerHTML=`<style>:host{color-scheme:light dark}button,section{font:13px system-ui;color:#fff;background:#242424;border:1px solid #666;border-radius:10px}button{width:36px;height:36px;font-size:20px;opacity:.65;cursor:pointer;float:right}button:hover,button:focus{opacity:1}section{position:absolute;bottom:44px;right:0;width:min(270px,calc(100vw - 32px));max-height:min(65vh,calc(100dvh - 100px));overflow-y:auto;overscroll-behavior:contain;padding:10px;box-shadow:0 4px 20px #0005}section[hidden]{display:none}label{display:flex;align-items:center;gap:8px;padding:7px 2px;cursor:pointer}input{accent-color:#79a8ff}hr{border:0;border-top:1px solid #555}</style><button type="button" aria-label="Super Duper Mega settings" aria-expanded="false">🖕</button><section hidden><label><input type="checkbox" data-key="enabled">Enable toolkit</label><button type="button" data-reader style="float:none;width:100%;height:32px;font-size:13px;opacity:1;margin:4px 0">Open Reader Mode</button><button type="button" data-picker style="float:none;width:100%;height:32px;font-size:13px;opacity:1;margin:4px 0">Hide distracting item</button><button type="button" data-reset style="float:none;width:100%;height:32px;font-size:13px;opacity:1;margin:4px 0">Reset hidden items</button><small style="display:block;color:#bbb;padding:3px 2px">v4.11.0</small><hr>${Object.entries(labels).map(([k,v])=>`<label><input type="checkbox" data-key="${k}">${v}</label>`).join('')}</section>`;
        const button=root.querySelector('button'), panel=root.querySelector('section');
        root.querySelector('[data-reader]').addEventListener('click',()=>{panel.hidden=true;button.setAttribute('aria-expanded','false');safely(openReader);});
        root.querySelector('[data-picker]').onclick=()=>{panel.hidden=true;button.setAttribute('aria-expanded','false');safely(pickElement);};
        root.querySelector('[data-reset]').onclick=()=>{cosmeticRules=[];write('localStorage',cosmeticKey,cosmeticRules);applyCosmetic();};
        const refresh=()=>{for(const input of root.querySelectorAll('input')) input.checked=!!settings[input.dataset.key]; button.style.opacity=settings.enabled?'.65':'.35';};
        const close=()=>{panel.hidden=true;button.setAttribute('aria-expanded','false');};
        button.addEventListener('click',()=>{panel.hidden=!panel.hidden;button.setAttribute('aria-expanded',String(!panel.hidden));});
        panel.addEventListener('change',e=>{const k=e.target.dataset.key;if(!k)return;settings[k]=e.target.checked;write('localStorage',key,settings);safely(suppressAppMeta);refresh();schedule();});
        document.addEventListener('pointerdown',e=>{if(!e.composedPath().includes(host))close();},true);
        document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
        document.documentElement.append(host);refresh();
    }
    safely(menu); schedule();
    document.addEventListener('DOMContentLoaded',()=>{safely(menu);schedule();},{once:true});
    addEventListener('load',schedule,{once:true}); addEventListener('pageshow',schedule);
    for(const delay of [0,250,1000,3000,8000]) setTimeout(schedule,delay);
    setInterval(()=>{safely(menu);safely(recoverOrphanedScroll);},1500);
})();