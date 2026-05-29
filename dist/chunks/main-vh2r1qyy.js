function e(e){let{width:t,height:n,data:r}=e;return{kind:`tabular`,rows:Array.from({length:n},(e,n)=>Array.from({length:t},(e,i)=>{let a=n*t*4+i*4;return`${r[a]},${r[a+1]},${r[a+2]},${r[a+3]}`}))}}function t(e){let{width:t,height:n,data:r}=e;return{kind:`tabular`,rows:Array.from({length:n},(e,n)=>Array.from({length:t},(e,i)=>{let a=n*t*4+i*4,o=e=>e.toString(16).padStart(2,`0`);return`#${o(r[a])}${o(r[a+1])}${o(r[a+2])}${o(r[a+3])}`}))}}function n(e){let{width:t,height:n,data:r}=e;return{kind:`data`,value:{width:t,height:n,channels:4,colorSpace:`srgb`,pixels:Array.from({length:n},(e,n)=>Array.from({length:t},(e,i)=>{let a=n*t*4+i*4;return{r:r[a],g:r[a+1],b:r[a+2],a:r[a+3]}}))}}}function r(e,t=120){let n=Math.max(1,Math.floor(e.width/t)),r=n*2,i=Math.floor(e.width/n),a=Math.floor(e.height/r),o=Array.from({length:a},()=>``);for(let t=0;t<a;t++){let a=Array.from({length:i},()=>``);for(let o=0;o<i;o++){let i=o*n,s=t*r,c=0,l=0,u=0,d=0;for(let t=0;t<r&&s+t<e.height;t++){let r=(s+t)*e.width*4;for(let t=0;t<n&&i+t<e.width;t++){let n=r+(i+t)*4;c+=e.data[n],l+=e.data[n+1],u+=e.data[n+2],d++}}let f=(.2126*c+.7152*l+.0722*u)/Math.max(1,d)/255;a[o]=` .'\`^",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$`[Math.min(69,Math.floor(f*69))]}o[t]=a.join(``)}return{kind:`text`,content:o.join(`
`)}}function i(e,t,n){let r=``;for(let e=0;e<t.length;e++)r+=String.fromCharCode(t[e]);let i=typeof btoa<`u`?btoa(r):``,a=n.replace(/[<>&"]/g,``);return{kind:`text`,content:`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${a}</title>
<style>body{margin:0;background:#111;display:grid;place-items:center;min-height:100vh}img{max-width:100%;height:auto}</style>
</head>
<body>
<img alt="${a}" width="${e.width}" height="${e.height}" src="data:image/png;base64,${i}">
</body>
</html>
`}}function a(e,t){let n=``;for(let e=0;e<t.length;e++)n+=String.fromCharCode(t[e]);let r=typeof btoa<`u`?btoa(n):``;return{kind:`text`,content:`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${e.width}" height="${e.height}" viewBox="0 0 ${e.width} ${e.height}">
  <image width="${e.width}" height="${e.height}" xlink:href="data:image/png;base64,${r}" xmlns:xlink="http://www.w3.org/1999/xlink"/>
</svg>
`}}export{e as rasterToCsvRows,t as rasterToCsvHexRows,n as rasterToJson,r as rasterToAsciiText,i as rasterToHtml,a as rasterToSvg};