// @ts-nocheck
// Vendored from p2r3/envelope (GPL); converted to TypeScript module syntax for convrtr.
// DOCX style extraction and CSS generation added for convrtr.

import parseXML from "./parseXML";
import ZIPExtractor from "./extractZIP";

const getChild = (parent, tag) => {
  if (!parent) return parent;
  return parent._children.find((c) => c._tag === tag);
};

const getText = (element) => {
  return element?._children?.filter((c) => typeof c === "string").join("") || "";
};

const useProperty = (parent, path, found, notFound = null) => {
  const property = path.pop();
  const target = path.reduce(getChild, parent);
  if (target?.[property]) found(target[property]);
  else if (notFound) notFound();
};

const emuToPt = (emu) => {
  return Number((emu / 12700).toFixed(3));
};

// --- DOCX style/theme parsing helpers ---

const hasBoolProp = (element, attr) => {
  if (!element) return false;
  const val = element[attr];
  return val === undefined || (val !== "false" && val !== "0" && val !== "off");
};

const resolveFontFamily = (rFonts, themeFonts) => {
  if (!rFonts) return null;
  if (rFonts["w:ascii"] && rFonts["w:ascii"] !== "undefined") return rFonts["w:ascii"];
  if (rFonts["w:hAnsi"] && rFonts["w:hAnsi"] !== "undefined") return rFonts["w:hAnsi"];
  if (themeFonts) {
    const asciiTheme = rFonts["w:asciiTheme"];
    if (asciiTheme && themeFonts[asciiTheme]) return themeFonts[asciiTheme];
    const hAnsiTheme = rFonts["w:hAnsiTheme"];
    if (hAnsiTheme && themeFonts[hAnsiTheme]) return themeFonts[hAnsiTheme];
  }
  return null;
};

const runPropsToCSS = (rPr, themeFonts) => {
  if (!rPr) return "";
  let css = "";

  const rFonts = getChild(rPr, "w:rFonts");
  const fontFamily = resolveFontFamily(rFonts, themeFonts);
  if (fontFamily) css += `font-family:'${fontFamily}';`;

  useProperty(rPr, ["w:sz", "w:val"], (val) => (css += `font-size:${Number(val) / 2}pt;`));
  useProperty(rPr, ["w:color", "w:val"], (val) => (css += `color:#${val};`));
  useProperty(rPr, ["w:shd", "w:fill"], (val) => (css += `background:#${val};`));

  if (hasBoolProp(getChild(rPr, "w:b"), "w:val")) css += "font-weight:700;";
  if (hasBoolProp(getChild(rPr, "w:i"), "w:val")) css += "font-style:italic;";

  const uElem = getChild(rPr, "w:u");
  if (uElem) {
    const uVal = uElem["w:val"];
    if (uVal === undefined || (uVal !== "none" && uVal !== "false")) {
      css += "text-decoration:underline;";
    }
  }

  if (hasBoolProp(getChild(rPr, "w:strike"), "w:val")) css += "text-decoration:line-through;";

  return css;
};

const paraPropsToCSS = (pPr) => {
  if (!pPr) return "";
  let css = "";

  useProperty(pPr, ["w:jc", "w:val"], (direction) => {
    if (direction === "left") return;
    if (direction === "both") direction = "justify";
    css += `text-align:${direction};`;
  });
  useProperty(pPr, ["w:shd", "w:fill"], (val) => (css += `background:#${val};`));
  useProperty(
    pPr,
    ["w:spacing", "w:before"],
    (val) => (css += `margin-top:${Number(val) / 20}pt;`),
  );
  useProperty(
    pPr,
    ["w:spacing", "w:after"],
    (val) => (css += `margin-bottom:${Number(val) / 20}pt;`),
  );
  useProperty(pPr, ["w:spacing", "w:line"], (val) => {
    const n = Number(val);
    if (n > 0) css += `line-height:${(n / 240).toFixed(2)};`;
  });
  useProperty(pPr, ["w:ind", "w:left"], (val) => (css += `margin-left:${Number(val) / 20}pt;`));
  useProperty(pPr, ["w:ind", "w:right"], (val) => (css += `margin-right:${Number(val) / 20}pt;`));
  useProperty(
    pPr,
    ["w:ind", "w:firstLine"],
    (val) => (css += `text-indent:${Number(val) / 20}pt;`),
  );

  return css;
};

const parseThemeFonts = (themeXML) => {
  if (!themeXML) return null;
  try {
    const theme = parseXML(themeXML);
    const themeEls = getChild(getChild(theme[0], "a:theme"), "a:themeElements");
    if (!themeEls) return null;
    const fontScheme = getChild(themeEls, "a:fontScheme");
    if (!fontScheme) return null;
    const majorFont = getChild(getChild(fontScheme, "a:majorFont"), "a:latin")?.typeface;
    const minorFont = getChild(getChild(fontScheme, "a:minorFont"), "a:latin")?.typeface;
    return { majorHAnsi: majorFont || null, minorHAnsi: minorFont || null };
  } catch {
    return null;
  }
};

const buildDocxStyles = (stylesXML, themeFonts) => {
  const result = { css: "", styleMap: {} };
  if (!stylesXML) return result;

  let docDefaultsRPr = null;
  let defaultStyleId = null;
  const rawStyles = {};

  for (const child of stylesXML[0]._children) {
    if (typeof child !== "object" || !child) continue;

    if (child._tag === "w:docDefaults") {
      docDefaultsRPr = getChild(getChild(child, "w:rPrDefault"), "w:rPr");
      continue;
    }

    if (child._tag !== "w:style") continue;
    const styleId = child["w:styleId"];
    if (!styleId) continue;

    rawStyles[styleId] = {
      rPr: getChild(child, "w:rPr"),
      pPr: getChild(child, "w:pPr"),
      basedOn: getChild(getChild(child, "w:basedOn"), "w:val"),
      type: child["w:type"],
      isDefault: child["w:default"] === "1",
    };

    if (rawStyles[styleId].isDefault && child["w:type"] === "paragraph") {
      defaultStyleId = styleId;
    }
  }

  const resolvedCSS = {};

  const resolveStyle = (styleId, visited) => {
    if (!styleId || !rawStyles[styleId]) return "";
    if (visited.has(styleId)) return "";
    visited.add(styleId);
    if (resolvedCSS[styleId] !== undefined) return resolvedCSS[styleId];

    const s = rawStyles[styleId];
    let css = "";
    if (s.basedOn) css += resolveStyle(s.basedOn, visited);
    css += runPropsToCSS(s.rPr, themeFonts);
    css += paraPropsToCSS(s.pPr);
    resolvedCSS[styleId] = css;
    return css;
  };

  const defaultCSS = runPropsToCSS(docDefaultsRPr, themeFonts);

  let cssStr = "<style>";
  if (defaultCSS) cssStr += `.docx-normal{${defaultCSS}}\n`;

  for (const styleId in rawStyles) {
    const css = resolveStyle(styleId, new Set());
    if (!css) continue;
    const className = `docx-${styleId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    cssStr += `.${className}{${css}}\n`;
    result.styleMap[styleId] = className;
  }

  cssStr += "table{border-collapse:collapse}td{border:1px solid black}\n</style>";
  result.css = cssStr;
  result.defaultStyleId = defaultStyleId;
  return result;
};

// --- Paragraph and table processing ---

const processParagraph = async (p, media, listLevel, docxStyles) => {
  let html = "";

  const pProperties = getChild(p, "w:pPr");

  let pTag = "p";
  let pStyle = "";
  let pText = "";
  let pClass = "";
  let hasExplicitStyle = false;

  // Apply named style CSS class and detect headings
  useProperty(pProperties, ["w:pStyle", "w:val"], (value) => {
    hasExplicitStyle = true;
    if (docxStyles?.styleMap?.[value]) {
      pClass = docxStyles.styleMap[value];
    }
    if (value.startsWith("Heading")) {
      pTag = "h" + value.slice(7);
    }
  });

  // Apply default style class if no explicit paragraph style
  if (
    !hasExplicitStyle &&
    docxStyles?.defaultStyleId &&
    docxStyles.styleMap[docxStyles.defaultStyleId]
  ) {
    pClass = docxStyles.styleMap[docxStyles.defaultStyleId];
  }

  // Translate text-align style
  useProperty(pProperties, ["w:jc", "w:val"], (direction) => {
    if (direction === "left") return;
    if (direction === "both") direction = "justify";
    pStyle += `text-align:${direction};`;
  });
  // Handle unordered list depth
  const numberingId = getChild(getChild(pProperties, "w:numPr"), "w:numId")?.["w:val"];
  if (numberingId != 0)
    useProperty(
      pProperties,
      ["w:numPr", "w:ilvl", "w:val"],
      (level) => {
        if (isNaN(level)) return;
        level = Number(level);

        if (level > listLevel) {
          for (let i = listLevel; i < level; i++) html += "<ul>";
        } else {
          for (let i = level; i < listLevel; i++) html += "</ul>";
        }

        pTag = "li";
        listLevel = level;
      },
      () => {
        for (let i = -1; i < listLevel; i++) html += "</ul>";
        listLevel = -1;
      },
    );

  for (const r of p._children.filter((c) => c._tag === "w:r")) {
    // Handle images
    await new Promise((resolve, reject) => {
      useProperty(
        r,
        [
          "w:drawing",
          "wp:anchor",
          "a:graphic",
          "a:graphicData",
          "pic:pic",
          "pic:blipFill",
          "a:blip",
          "r:embed",
        ],
        async (embed) => {
          try {
            const target = media.rels.find((c) => c.Id === embed)?.Target;
            if (!target) return resolve();

            let width = "100%",
              height = "100%";
            useProperty(
              r,
              ["w:drawing", "wp:anchor", "wp:extent", "cx"],
              (cx) => (width = emuToPt(cx) + "pt"),
            );
            useProperty(
              r,
              ["w:drawing", "wp:anchor", "wp:extent", "cy"],
              (cy) => (height = emuToPt(cy) + "pt"),
            );

            try {
              const path = "word/" + target;
              const base64 = media.zip.extractBase64(path);
              const mime = media.types.find((c) => c.PartName === "/" + path)?.ContentType;
              html += `<img src="data:${mime};base64,${base64}" style="width:${width};height:${height}"></img>`;
            } catch (err) {
              console.warn(`[parseDOCX] missing embedded image: word/${target}`, err);
              html += `<img src="" alt="Missing image: word/${target}" style="width:${width};height:${height}"></img>`;
            }
          } finally {
            resolve();
          }
        },
        resolve,
      );
    });

    const rText = getText(getChild(r, "w:t"));
    const rProperties = getChild(r, "w:rPr");

    let rStyle = "";

    let tmp;
    const format = {
      bold: (tmp = getChild(rProperties, "w:b")) && tmp["w:val"] !== "false",
      italic: (tmp = getChild(rProperties, "w:i")) && tmp["w:val"] !== "false",
      under: (tmp = getChild(rProperties, "w:u")) && tmp["w:val"] !== "false",
      strike: (tmp = getChild(rProperties, "w:strike")) && tmp["w:val"] !== "false",
    };

    useProperty(rProperties, ["w:color", "w:val"], (val) => (rStyle += `color:#${val};`));
    useProperty(rProperties, ["w:shd", "w:fill"], (val) => (rStyle += `background:#${val};`));
    useProperty(
      rProperties,
      ["w:sz", "w:val"],
      (val) => (rStyle += `font-size:${Number(val) / 2}pt;`),
    );
    useProperty(rProperties, ["w:rFonts", "w:ascii"], (val) => (rStyle += `font-family:'${val}';`));

    if (format.bold) pText += "<b>";
    if (format.italic) pText += "<i>";
    if (format.under) pText += "<u>";
    if (format.strike) pText += "<s>";

    if (rStyle) {
      pText += `<span style="${rStyle}">${rText}</span>`;
    } else {
      pText += rText;
    }

    if (format.bold) pText += "</b>";
    if (format.italic) pText += "</i>";
    if (format.under) pText += "</u>";
    if (format.strike) pText += "</s>";
  }

  const attrs = [];
  if (pClass) attrs.push(`class="${pClass}"`);
  if (pStyle) attrs.push(`style="${pStyle}"`);
  const attrStr = attrs.length ? " " + attrs.join(" ") : "";
  html += `<${pTag}${attrStr}>${pText}</${pTag}>`;
  return { html, listLevel };
};

const processTable = async (table, media, listLevel, docxStyles) => {
  let html = "<table style='width:100%;border-collapse:collapse'>";

  const rows = table._children.filter((c) => c._tag === "w:tr");
  for (const row of rows) {
    html += "<tr>";

    const columns = row._children.filter((c) => c._tag === "w:tc");
    for (const column of columns) {
      html += "<td style='border:1px solid black'>";

      const paragraph = getChild(column, "w:p");
      const pOutput = await processParagraph(paragraph, media, listLevel, docxStyles);
      html += pOutput.html;
      listLevel = pOutput.listLevel;

      html += "</td>";
    }

    html += "</tr>";
  }

  html += "</table>";
  return { html, listLevel };
};

// --- Main entry point ---

const parseDOCX = async (bytes) => {
  const zip = new ZIPExtractor(bytes);

  const documentXML = zip.extractText("word/document.xml");
  const relationshipsXML = zip.extractText("word/_rels/document.xml.rels");
  const contentTypesXML = zip.extractText("[Content_Types].xml");

  // Extract styles for CSS generation (optional files)
  let stylesXML = null;
  try {
    stylesXML = parseXML(zip.extractText("word/styles.xml"));
  } catch {
    // styles.xml is optional
  }

  let themeXML = null;
  try {
    themeXML = zip.extractText("word/theme/theme1.xml");
  } catch {
    // theme.xml is optional
  }

  const themeFonts = parseThemeFonts(themeXML);
  const docxStyles = buildDocxStyles(stylesXML, themeFonts);

  const doc = parseXML(documentXML);
  const media = {
    rels: parseXML(relationshipsXML)[0]._children,
    types: parseXML(contentTypesXML)[0]._children.filter((c) => c._tag === "Override"),
    zip,
  };

  let listLevel = -1;
  let outputHTML = docxStyles.css;

  const elements = doc[0]._children[0]._children;
  for (const element of elements) {
    switch (element._tag) {
      case "w:tbl": {
        const output = await processTable(element, media, listLevel, docxStyles);
        outputHTML += output.html;
        listLevel = output.listLevel;
        break;
      }

      case "w:p": {
        const output = await processParagraph(element, media, listLevel, docxStyles);
        outputHTML += output.html;
        listLevel = output.listLevel;
        break;
      }

      default:
        break;
    }
  }

  return outputHTML;
};

export default parseDOCX;
