import{__toESM as e}from"./main-k3vjccm0.js";var t=595.28,n=841.89,r=96,i=72,a=2,o=Math.round(n/i*r*a);function s(e,t){return`<!DOCTYPE html>
<html><head><meta charset="utf-8">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{
  width:${t}px;
  padding:${Math.round(56.69/i*r)}px;
  font-family:Helvetica,Arial,sans-serif;
  font-size:11pt;
  line-height:1.4;
  color:#000;
  overflow:hidden;
}
table{border-collapse:collapse;width:100%}
td{border:1px solid #000;padding:4px}
img{max-width:100%}
h1{font-size:20pt;margin:12pt 0 6pt}
h2{font-size:16pt;margin:10pt 0 5pt}
h3{font-size:14pt;margin:8pt 0 4pt}
h4{font-size:12pt;margin:6pt 0 3pt}
h5,h6{font-size:11pt;margin:4pt 0 2pt}
p{margin:4pt 0}
ul,ol{margin:4pt 0;padding-left:20pt}
</style></head><body>${e}</body></html>`}function c(e){let t=e.getContext(`2d`);if(!t)return!1;let{data:n}=t.getImageData(0,0,e.width,e.height);for(let e=0;e<n.length;e+=64){let t=n[e],r=n[e+1],i=n[e+2];if(n[e+3]!==0&&(t<250||r<250||i<250))return!0}return!1}function l(e){let t=new DOMParser().parseFromString(e,`text/html`);for(let e of t.querySelectorAll(`img,video,audio,iframe,object,embed,canvas,svg`))e.remove();for(let e of t.querySelectorAll(`link[rel='stylesheet']`))e.remove();for(let e of t.querySelectorAll(`style`))e.textContent=(e.textContent??``).replace(/url\((?!['"]?data:)[^)]+\)/gi,`none`);for(let e of t.querySelectorAll(`[style]`)){let t=e.getAttribute(`style`)??``;e.setAttribute(`style`,t.replace(/url\((?!['"]?data:)[^)]+\)/gi,`none`))}return t.body.innerHTML}function u(e){return e instanceof Error?e.name===`SecurityError`||/tainted canvases/i.test(e.message):!1}function d(e){let t=(new DOMParser().parseFromString(e,`text/html`).body.textContent??``).replace(/\r\n/g,`
`).replace(/\n{3,}/g,`

`).trim();if(t.length>0)return t;let n=e.replace(/<[^>]*>/g,` `).replace(/\s+/g,` `).trim();return n.length>0?n:`Unable to render HTML content. Showing fallback output.`}async function f(e){let{PDFDocument:r,StandardFonts:i}=await import(`./index-f44jze99.js`),a=await r.create(),o=await a.embedFont(i.Helvetica),s=t-96,c=Math.floor((n-96)/15),l=[];for(let t of e.split(`
`)){if(t.length===0){l.push(``);continue}let e=t.split(/\s+/),n=``;for(let t of e){let e=n?`${n} ${t}`:t;o.widthOfTextAtSize(e,11)<=s?n=e:(n&&l.push(n),n=t)}n&&l.push(n)}let u=Math.max(1,Math.ceil(l.length/Math.max(1,c)));for(let e=0;e<u;e++){let r=a.addPage([t,n]),i=e*c,s=Math.min(l.length,i+c);for(let e=i;e<s;e++){let t=n-48-(e-i)*15;r.drawText(l[e]??``,{x:48,y:t,size:11,font:o})}}return await a.save()}async function p(s){let l=Math.round((t-113.38)/i*r),u=document.createElement(`iframe`);u.style.cssText=[`position:fixed`,`left:-100000px`,`top:0`,`width:${l}px`,`height:10000px`,`border:0`,`background:#fff`,`pointer-events:none`,`z-index:-1`].join(`;`),document.body.appendChild(u);try{await new Promise((e,t)=>{u.onload=()=>e(),u.onerror=()=>t(Error(`Failed to initialize PDF render iframe`)),u.srcdoc=s});let r=u.contentWindow,i=u.contentDocument;if(!r||!i||!i.body)throw Error(`Failed to access PDF render iframe document`);i.fonts?.ready&&await i.fonts.ready,await new Promise(e=>r.requestAnimationFrame(()=>e(void 0))),await new Promise(e=>r.requestAnimationFrame(()=>e(void 0)));let d=(await import(`./html2canvas-21tn7r01.js`).then(t=>e(t.default,1))).default,f=Math.max(1,Math.ceil(i.documentElement.scrollWidth||i.body.scrollWidth||l)),p=Math.max(1,Math.ceil(i.documentElement.scrollHeight||i.body.scrollHeight||o)),m=await d(i.body,{backgroundColor:`#ffffff`,scale:a,useCORS:!0,logging:!1,width:f,height:p,windowWidth:f,windowHeight:p});if(!c(m))throw Error(`HTML rendered to a blank canvas`);let{PDFDocument:h}=await import(`./index-f44jze99.js`),g=await h.create(),_=t,v=n,y=Math.ceil(m.height/o);for(let e=0;e<y;e++){let t=e*o,n=Math.min(o,m.height-t),r=document.createElement(`canvas`);r.width=m.width,r.height=n,r.getContext(`2d`).drawImage(m,0,t,m.width,n,0,0,m.width,n);let i=await new Promise((e,t)=>{try{r.toBlob(n=>{if(!n){t(Error(`Failed to render page PNG blob`));return}e(n)},`image/png`)}catch(e){t(e)}}),a=new Uint8Array(await i.arrayBuffer()),s=await g.embedPng(a),c=g.addPage([_,v]),l=n/m.width*_;c.drawImage(s,{x:0,y:v-l,width:_,height:l})}return await g.save()}finally{u.remove()}}async function m(e){let n=Math.round((t-113.38)/i*r),a=s(e,n);try{return await p(a)}catch(t){console.warn(`[htmlToPdf] primary renderer failed; retrying with sanitized HTML.`,t);let r=l(e),i=s(r,n);try{return await p(i)}catch(t){return u(t)?console.warn(`[htmlToPdf] canvas tainted after sanitize; falling back to text-only PDF.`):console.warn(`[htmlToPdf] sanitized renderer failed; falling back to text-only PDF.`,t),await f(d(r)||d(e))}}}export{m as htmlToPdf};