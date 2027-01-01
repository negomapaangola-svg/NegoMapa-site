/**
 * Estilos da home: identidade liquid glass, com âmbito restrito a .nm-home.
 * Não altera o design system global nem o tema da aplicação.
 */
const css = `
.nm-home{--shadow-soft:0 12px 36px -24px rgb(0 0 0/.28);--bg:#fffaf6;--text:#171717;--muted:#626262;--line:rgba(120,100,85,.2);--card:rgba(255,255,255,.78);--soft:rgba(255,239,226,.72);--accent:#B3330F;--accent-d:#8A2810;--on-accent:#fff;background:var(--bg);color:var(--text);font:15px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color-scheme:light;overflow-x:clip}
.dark .nm-home{--bg:#101820;--text:#f5f1ed;--muted:#c0c8cf;--line:rgba(220,230,240,.17);--card:rgba(28,39,49,.82);--soft:rgba(89,55,34,.34);--accent:#ff914d;--accent-d:#f47731;--on-accent:#10222E;color-scheme:dark}
@media(prefers-color-scheme:dark){:root:not(.light) .nm-home{--bg:#101820;--text:#f5f1ed;--muted:#c0c8cf;--line:rgba(220,230,240,.17);--card:rgba(28,39,49,.82);--soft:rgba(89,55,34,.34);--accent:#ff914d;--accent-d:#f47731;--on-accent:#10222E;color-scheme:dark}}
.nm-home *{box-sizing:border-box}
.nm-home .nm-atalhos{margin-top:14px;display:grid;gap:10px}
.nm-home .nm-atalho-lista{list-style:none;margin:0;padding:0;display:flex;flex-wrap:nowrap;gap:8px;overflow-x:auto;padding-bottom:4px}
.nm-home .nm-atalho-lista>li{flex:0 0 auto;min-width:max-content}
.nm-home .nm-atalhos-titulo{margin:4px 0 0;font-size:13px;color:var(--muted);font-weight:600;text-align:left}
.nm-home .nm-atalho{display:flex;align-items:center;justify-content:center;flex:0 0 auto;min-height:48px;padding:10px 18px;border:1px solid var(--line);border-radius:18px;background:var(--card);box-shadow:var(--shadow-soft);text-decoration:none;transition:border-color .18s,background .18s,transform .18s}
.nm-home .nm-atalho img{width:36px;height:36px;max-width:100%}
.nm-home .nm-atalho:hover{border-color:var(--accent);background:var(--soft);transform:translateY(-1px)}
.nm-home .nm-atalho:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.nm-home .nm-atalho-texto{font-size:15px;font-weight:700;white-space:nowrap}
@keyframes nm-rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.nm-home .nm-path-card,.nm-home .nm-step{animation:nm-rise var(--duration-fast) var(--ease-out-soft) both;animation-delay:calc(var(--i,0) * 20ms)}
.nm-home a{color:inherit}
.nm-home h1,.nm-home h2,.nm-home h3{margin:0;line-height:1.2;text-wrap:balance}
.nm-home h1{font-size:clamp(2.15rem,5.2vw,4.1rem);letter-spacing:-.045em;font-weight:800;max-width:24ch}
.nm-home h2{font-size:clamp(1.45rem,3vw,2rem);letter-spacing:-.025em;font-weight:750}
.nm-home h3{font-size:1.12rem;font-weight:700}
.nm-home p{margin:0}
.nm-wrap{max-width:1160px;margin:0 auto;padding:clamp(28px,5vw,64px) 18px 64px}
@media(min-width:640px){.nm-wrap{padding-inline:28px}}
.nm-hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-areas:'content media';align-items:center;gap:clamp(24px,4vw,52px);text-align:left;padding:clamp(28px,5vw,56px) 0 clamp(42px,6vw,70px)}
.nm-hero-content{grid-area:content;width:100%;max-width:900px;min-width:0;display:flex;flex-direction:column;align-items:flex-start}
.nm-eyebrow{display:inline-block;font-size:.78rem;font-weight:750;letter-spacing:.1em;text-transform:uppercase;color:var(--accent);margin-bottom:18px}
.nm-hero h1{margin:0}
.nm-lead{color:var(--muted);font-size:clamp(1rem,1.8vw,1.2rem);max-width:780px;margin:16px 0 0!important}
.nm-search-section{width:100%;margin:24px 0 0;max-width:none}
.nm-search{display:grid;grid-template-columns:minmax(0,1fr) minmax(150px,.55fr) auto;gap:8px;align-items:center;padding:8px;border:1px solid var(--line);border-radius:22px;background:var(--card);box-shadow:var(--shadow-soft);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
.nm-search input,.nm-search select{width:100%;min-width:0;min-height:52px;border:0;border-radius:13px;background:transparent;outline:none;padding:12px 14px;color:var(--text);font:inherit}
.nm-search input::placeholder{color:var(--muted);opacity:1}
.nm-search select{border-left:1px solid var(--line);border-radius:0}
.nm-search input:focus-visible,.nm-search select:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.nm-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;border:1px solid transparent;border-radius:13px;padding:12px 22px;font:inherit;font-weight:700;cursor:pointer;text-decoration:none;transition:background .15s,border-color .15s,transform .15s;white-space:nowrap}
.nm-home .nm-btn-p{background:var(--accent);color:var(--on-accent)}
.nm-home .nm-btn-p:hover{background:var(--accent-d);color:var(--on-accent);transform:translateY(-1px)}
.nm-home .nm-btn-g{background:var(--card);color:var(--text);border-color:var(--line)}
.nm-home .nm-btn-g:hover{border-color:var(--accent);background:var(--soft)}
.nm-hero-secondary{display:inline-flex;align-items:center;gap:8px;margin-top:20px;color:var(--text)!important;font-weight:650;text-decoration:none}
.nm-hero-secondary span{color:var(--accent);font-size:1.2rem}
.nm-hero-secondary:hover{text-decoration:underline;text-underline-offset:4px}
.nm-hero-media{grid-area:media;width:100%;min-width:0;display:grid;place-items:center;overflow:hidden;border:1px solid var(--line);border-radius:22px;background:var(--card);box-shadow:var(--shadow-soft);padding:12px}
.nm-hero-image{display:block;width:100%;height:auto;max-height:460px;object-fit:contain;border-radius:14px}
.nm-sec{padding:clamp(34px,5vw,58px) 0}
.nm-sec-head{margin-bottom:22px}
.nm-sec-head p{color:var(--muted);margin-top:8px}
.nm-path-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:14px;width:100%}
.nm-path-card{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:8px;min-width:0;min-height:148px;padding:20px 18px;border:1px solid var(--line);border-radius:18px;background:var(--card);box-shadow:var(--shadow-soft);text-decoration:none;transition:border-color .2s,transform .2s,background .2s,box-shadow .2s}
.nm-path-card:hover,.nm-path-card:focus-visible{border-color:var(--accent);transform:translateY(-3px);box-shadow:0 16px 34px -24px rgb(0 0 0/.42);outline:none}
.nm-path-card h3,.nm-path-link{margin-inline:0}
.nm-path-count{display:block;color:var(--accent);font-size:clamp(1.8rem,4vw,2.8rem);font-weight:850;line-height:1.05;letter-spacing:-.045em;font-variant-numeric:tabular-nums}
.nm-path-link{margin-top:auto;color:var(--accent);font-size:.9rem;font-weight:700}
.nm-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
.nm-step{display:flex;flex-direction:column;gap:14px;min-width:0;padding:12px;border:1px solid var(--line);border-radius:16px;background:var(--card);box-shadow:var(--shadow-soft)}
.nm-step-media{width:100%;aspect-ratio:5/3;overflow:hidden;border-radius:12px;background:var(--soft)}
.nm-step-copy{display:flex;gap:14px;align-items:flex-start;padding:2px 2px 6px}
.nm-step-number{display:grid;place-items:center;flex:none;width:38px;height:38px;border:1px solid var(--line);border-radius:50%;color:var(--accent);font-weight:800}
.nm-step p{margin-top:6px;color:var(--muted);font-size:.94rem}
.nm-trust{display:flex;align-items:center;justify-content:center;gap:12px;padding:20px;border-block:1px solid var(--line);color:var(--muted);text-align:center}
.nm-trust svg{flex:none;color:var(--accent)}
.nm-cta-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.nm-cta{display:flex;flex-direction:column;align-items:flex-start;gap:12px;min-width:0;padding:16px;border:1px solid var(--line);border-radius:16px;background:var(--card);box-shadow:var(--shadow-soft);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
.nm-cta-image{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border-radius:12px}
.nm-cta p{color:var(--muted)}
.nm-cta .nm-btn{margin-top:6px}
.nm-home a:focus-visible,.nm-home button:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.nm-mobile-nav{display:none}
@media(max-width:640px){
  .nm-mobile-nav{position:fixed;z-index:80;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));padding:8px max(10px,env(safe-area-inset-left)) calc(8px + env(safe-area-inset-bottom));border-top:1px solid var(--line);background:rgba(255,250,246,.96);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);box-shadow:0 -8px 28px -20px rgb(0 0 0/.3)}
  .dark .nm-mobile-nav{background:rgba(16,24,32,.96)}
  .nm-mobile-nav-item{position:relative;display:flex;min-width:0;min-height:52px;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:var(--muted);font-size:11px;font-weight:600;text-decoration:none}
  .nm-mobile-nav-item svg{width:22px;height:22px}
  .nm-mobile-nav-item.is-active{color:var(--accent)}
  .nm-mobile-nav-item.is-active:after{content:"";position:absolute;bottom:calc(3px + env(safe-area-inset-bottom));width:28px;height:2px;border-radius:2px;background:var(--accent)}
}
@media(min-width:641px) and (max-width:1000px){.nm-path-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.nm-hero{gap:24px}.nm-hero h1{font-size:clamp(2rem,4vw,3rem)}}
@media(max-width:640px){
  .nm-wrap{padding:18px 16px 104px}
  .nm-hero{grid-template-areas:'content' 'media';}
  .nm-hero-content{align-items:stretch;text-align:left}
  .nm-hero h1{font-size:clamp(1.9rem,8vw,2.5rem)}
  .nm-home .nm-eyebrow{margin-bottom:10px}
  .nm-home .nm-lead{font-size:.98rem}
  .nm-home .nm-hero-secondary{align-self:flex-start;margin-top:16px}
  .nm-atalhos{width:calc(100vw - 32px);max-width:calc(100vw - 32px);gap:12px}
  .nm-atalho-lista{scrollbar-width:none;scroll-snap-type:x proximity}
  .nm-atalho-lista::-webkit-scrollbar{display:none}
  .nm-atalho-lista>li{scroll-snap-align:start}
  .nm-atalho{min-height:48px}
  .nm-hero{grid-template-columns:minmax(0,1fr);gap:20px;text-align:left;padding:12px 0 30px}
  .nm-hero-content{max-width:none;align-items:flex-start}
  .nm-hero h1{font-size:clamp(2rem,9vw,2.8rem)}
  .nm-lead{margin-top:16px!important}
  .nm-search-section{margin-top:22px}
  .nm-search{grid-template-columns:minmax(0,1fr);gap:4px;padding:7px;border-radius:18px}
  .nm-search select{border-left:0;border-top:1px solid var(--line)}
  .nm-search .nm-btn{width:100%;margin-top:4px}
  .nm-hero-media{padding:7px}
  .nm-hero-image{max-height:none}
  .nm-path-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .nm-path-card{min-height:112px;padding:14px 12px}
  .nm-steps{grid-template-columns:minmax(0,1fr);gap:12px}
  .nm-step{padding:10px}
  .nm-cta-grid{grid-template-columns:minmax(0,1fr)}
  .nm-cta{padding:12px}
  .nm-cta .nm-btn{width:100%;white-space:normal;text-align:center}
}
`;

export function HomeStyles() {
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}
