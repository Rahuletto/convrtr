import"./main-k3vjccm0.js";async function e(e){let t=(await import(`./turndown.browser.es-zbhhngyr.js`)).default;return new t().turndown(e)}async function t(e){return(await import(`./marked.esm-1w2ff8xx.js`)).marked(e)}async function n(e){return`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Text Document</title>
</head>
<body>
<pre>${(e=>e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`))(e)}</pre>
</body>
</html>
`}export{n as textToHtml,t as markdownToHtml,e as htmlToMarkdown};