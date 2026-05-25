/**
 * Data-domain bridges for format-to-format conversions: JSON, XML, YAML, and TOML.
 */

import jsyaml from "js-yaml";

export function jsonToYaml(data: any): string {
  return jsyaml.dump(data);
}

export function yamlToJson(yamlText: string): any {
  return jsyaml.load(yamlText) as any;
}

export function jsonToXml(data: any): string {
  function toXml(val: any, indent = ""): string {
    if (val === null || val === undefined) return "";
    if (typeof val === "object") {
      if (Array.isArray(val)) {
        return val.map(item => `${indent}<item>\n${toXml(item, indent + "  ")}\n${indent}</item>`).join("\n");
      } else {
        const parts: string[] = [];
        for (const k in val) {
          const safeKey = k.replace(/[^a-zA-Z0-9_-]/g, "_");
          const inner = toXml(val[k], indent + "  ");
          if (inner.includes("\n")) {
            parts.push(`${indent}<${safeKey}>\n${inner}\n${indent}</${safeKey}>`);
          } else {
            parts.push(`${indent}<${safeKey}>${inner}</${safeKey}>`);
          }
        }
        return parts.join("\n");
      }
    }
    return String(val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
  
  const innerXml = toXml(data, "  ");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<root>\n${innerXml}\n</root>\n`;
}

export function xmlToJson(xmlText: string): any {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "application/xml");
  
  function nodeToJs(node: Node): any {
    if (node.nodeType === 3) { // Text node
      const val = node.nodeValue?.trim();
      return val || null;
    }
    if (node.nodeType !== 1) return null; // Element node only
    
    const obj: any = {};
    let textContent = "";
    let hasElements = false;
    
    const childNodes = node.childNodes;
    for (let i = 0; i < childNodes.length; i++) {
      const child = childNodes[i];
      if (child.nodeType === 1) { // element
        hasElements = true;
        const name = child.nodeName;
        const val = nodeToJs(child);
        if (obj[name] !== undefined) {
          if (!Array.isArray(obj[name])) {
            obj[name] = [obj[name]];
          }
          obj[name].push(val);
        } else {
          obj[name] = val;
        }
      } else if (child.nodeType === 3) { // text
        textContent += child.nodeValue ?? "";
      }
    }
    
    if (!hasElements) {
      const trimmed = textContent.trim();
      if (trimmed === "true") return true;
      if (trimmed === "false") return false;
      const num = Number(trimmed);
      if (trimmed !== "" && !isNaN(num)) return num;
      return trimmed;
    }
    
    return obj;
  }
  
  const root = doc.documentElement;
  if (!root || root.nodeName === "parsererror") {
    throw new Error("Invalid XML file");
  }
  return { [root.nodeName]: nodeToJs(root) };
}

export function jsonToToml(data: any): string {
  function serialize(obj: any, prefix = ""): string {
    let out = "";
    const tables: Array<{ key: string; val: any }> = [];
    
    for (const k in obj) {
      const val = obj[k];
      if (val === null || val === undefined) continue;
      
      const safeKey = /^[a-zA-Z0-9_-]+$/.test(k) ? k : `"${k.replace(/"/g, '\\"')}"`;
      
      if (typeof val === "object" && !Array.isArray(val)) {
        tables.push({ key: prefix ? `${prefix}.${safeKey}` : safeKey, val });
      } else if (Array.isArray(val)) {
        if (val.length > 0 && typeof val[0] === "object") {
          val.forEach((item) => {
            out += `\n[[${prefix ? `${prefix}.${safeKey}` : safeKey}]]\n`;
            out += serialize(item, prefix ? `${prefix}.${safeKey}` : safeKey);
          });
        } else {
          out += `${safeKey} = ${JSON.stringify(val)}\n`;
        }
      } else {
        out += `${safeKey} = ${JSON.stringify(val)}\n`;
      }
    }
    
    tables.forEach(({ key, val }) => {
      out += `\n[${key}]\n`;
      out += serialize(val, key);
    });
    
    return out;
  }
  
  if (typeof data !== "object" || Array.isArray(data) || data === null) {
    throw new Error("TOML requires a root object / key-value table");
  }
  return serialize(data).trim() + "\n";
}

export function tomlToJson(tomlText: string): any {
  const lines = tomlText.split(/\r?\n/);
  const root: any = {};
  let currentGroup = root;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === "" || line.startsWith("#")) continue;
    
    if (line.startsWith("[[") && line.endsWith("]]")) {
      const name = line.slice(2, -2).trim();
      const parts = name.split(".");
      let cur = root;
      for (let p = 0; p < parts.length - 1; p++) {
        cur[parts[p]] = cur[parts[p]] || {};
        cur = cur[parts[p]];
      }
      const last = parts[parts.length - 1];
      cur[last] = cur[last] || [];
      if (!Array.isArray(cur[last])) {
        cur[last] = [cur[last]];
      }
      const newTable = {};
      cur[last].push(newTable);
      currentGroup = newTable;
      continue;
    }
    
    if (line.startsWith("[") && line.endsWith("]")) {
      const name = line.slice(1, -1).trim();
      const parts = name.split(".");
      let cur = root;
      for (let p = 0; p < parts.length - 1; p++) {
        cur[parts[p]] = cur[parts[p]] || {};
        cur = cur[parts[p]];
      }
      const last = parts[parts.length - 1];
      cur[last] = cur[last] || {};
      currentGroup = cur[last];
      continue;
    }
    
    const idx = line.indexOf("=");
    if (idx === -1) continue;
    
    const key = line.substring(0, idx).trim();
    let valStr = line.substring(idx + 1).trim();
    
    if (valStr.includes("#") && !valStr.startsWith('"') && !valStr.startsWith("'")) {
      valStr = valStr.substring(0, valStr.indexOf("#")).trim();
    }
    
    let value: any;
    if (valStr.startsWith('"') && valStr.endsWith('"')) {
      value = valStr.slice(1, -1);
    } else if (valStr.startsWith("'") && valStr.endsWith("'")) {
      value = valStr.slice(1, -1);
    } else if (valStr === "true") {
      value = true;
    } else if (valStr === "false") {
      value = false;
    } else if (valStr.startsWith("[") && valStr.endsWith("]")) {
      try {
        value = JSON.parse(valStr);
      } catch {
        value = valStr.slice(1, -1).split(",").map(v => v.trim().replace(/^['"]|['"]$/g, ""));
      }
    } else {
      const num = Number(valStr);
      value = isNaN(num) ? valStr : num;
    }
    
    currentGroup[key] = value;
  }
  
  return root;
}
