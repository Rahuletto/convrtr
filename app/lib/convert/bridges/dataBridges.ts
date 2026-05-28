/**
 * Data-domain bridges for format-to-format conversions: JSON, XML, YAML, and TOML.
 */

import jsyaml from "js-yaml";

// ---------------------------------------------------------------------------
// JSON <-> YAML
// ---------------------------------------------------------------------------

export function jsonToYaml(data: unknown): string {
  return jsyaml.dump(data);
}

export function yamlToJson(yamlText: string): unknown {
  return jsyaml.load(yamlText);
}

// ---------------------------------------------------------------------------
// JSON <-> XML
// ---------------------------------------------------------------------------

function escapeXml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function toXml(val: unknown, indent = ""): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "object") {
    if (Array.isArray(val)) {
      return val
        .map((item) => `${indent}<item>\n${toXml(item, indent + "  ")}\n${indent}</item>`)
        .join("\n");
    }
    const parts: string[] = [];
    for (const k in val as Record<string, unknown>) {
      const safeKey = k.replace(/[^a-zA-Z0-9_-]/g, "_");
      const inner = toXml((val as Record<string, unknown>)[k], indent + "  ");
      if (inner.includes("\n")) {
        parts.push(`${indent}<${safeKey}>\n${inner}\n${indent}</${safeKey}>`);
      } else {
        parts.push(`${indent}<${safeKey}>${inner}</${safeKey}>`);
      }
    }
    return parts.join("\n");
  }
  return escapeXml(String(val));
}

export function jsonToXml(data: unknown): string {
  const innerXml = toXml(data, "  ");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<root>\n${innerXml}\n</root>\n`;
}

function nodeToJs(node: Node): unknown {
  if (node.nodeType === 3) {
    const val = node.nodeValue?.trim();
    return val || null;
  }
  if (node.nodeType !== 1) return null;

  const obj: Record<string, unknown> = {};
  let textContent = "";
  let hasElements = false;

  const childNodes = node.childNodes;
  for (let i = 0; i < childNodes.length; i++) {
    const child = childNodes[i];
    if (child.nodeType === 1) {
      hasElements = true;
      const name = child.nodeName;
      const val = nodeToJs(child);
      if (obj[name] !== undefined) {
        if (!Array.isArray(obj[name])) {
          obj[name] = [obj[name]];
        }
        (obj[name] as unknown[]).push(val);
      } else {
        obj[name] = val;
      }
    } else if (child.nodeType === 3) {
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

export function xmlToJson(xmlText: string): unknown {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "application/xml");

  const root = doc.documentElement;
  if (!root || root.nodeName === "parsererror") {
    throw new Error("Invalid XML file");
  }
  return { [root.nodeName]: nodeToJs(root) };
}

// ---------------------------------------------------------------------------
// JSON <-> TOML
// ---------------------------------------------------------------------------

function serializeToml(obj: Record<string, unknown>, prefix = ""): string {
  let out = "";
  const tables: Array<{ key: string; val: Record<string, unknown> }> = [];

  for (const k in obj) {
    const val = obj[k];
    if (val === null || val === undefined) continue;

    const safeKey = /^[a-zA-Z0-9_-]+$/.test(k) ? k : `"${k.replace(/"/g, '\\"')}"`;

    if (typeof val === "object" && !Array.isArray(val)) {
      tables.push({
        key: prefix ? `${prefix}.${safeKey}` : safeKey,
        val: val as Record<string, unknown>,
      });
    } else if (Array.isArray(val)) {
      if (val.length > 0 && typeof val[0] === "object") {
        val.forEach((item) => {
          const tableKey = prefix ? `${prefix}.${safeKey}` : safeKey;
          out += `\n[[${tableKey}]]\n`;
          out += serializeToml(item as Record<string, unknown>, tableKey);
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
    out += serializeToml(val, key);
  });

  return out;
}

export function jsonToToml(data: unknown): string {
  let rootObj: Record<string, unknown>;
  if (Array.isArray(data)) {
    rootObj = { items: data };
  } else if (typeof data === "object" && data !== null) {
    rootObj = data as Record<string, unknown>;
  } else {
    rootObj = { value: data };
  }
  return serializeToml(rootObj).trim() + "\n";
}

export function tomlToJson(tomlText: string): unknown {
  const lines = tomlText.split(/\r?\n/);
  const root: Record<string, unknown> = {};
  let currentGroup: Record<string, unknown> = root;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === "" || line.startsWith("#")) continue;

    if (line.startsWith("[[") && line.endsWith("]]")) {
      const name = line.slice(2, -2).trim();
      const parts = name.split(".");
      let cur = root;
      for (let p = 0; p < parts.length - 1; p++) {
        cur[parts[p]] = cur[parts[p]] || {};
        cur = cur[parts[p]] as Record<string, unknown>;
      }
      const last = parts[parts.length - 1];
      cur[last] = cur[last] || [];
      if (!Array.isArray(cur[last])) {
        cur[last] = [cur[last]];
      }
      const newTable: Record<string, unknown> = {};
      (cur[last] as unknown[]).push(newTable);
      currentGroup = newTable;
      continue;
    }

    if (line.startsWith("[") && line.endsWith("]")) {
      const name = line.slice(1, -1).trim();
      const parts = name.split(".");
      let cur = root;
      for (let p = 0; p < parts.length - 1; p++) {
        cur[parts[p]] = cur[parts[p]] || {};
        cur = cur[parts[p]] as Record<string, unknown>;
      }
      const last = parts[parts.length - 1];
      cur[last] = cur[last] || {};
      currentGroup = cur[last] as Record<string, unknown>;
      continue;
    }

    const idx = line.indexOf("=");
    if (idx === -1) continue;

    const key = line.substring(0, idx).trim();
    let valStr = line.substring(idx + 1).trim();

    if (valStr.includes("#") && !valStr.startsWith('"') && !valStr.startsWith("'")) {
      valStr = valStr.substring(0, valStr.indexOf("#")).trim();
    }

    let value: unknown;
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
        value = valStr
          .slice(1, -1)
          .split(",")
          .map((v) => v.trim().replace(/^['"]|['"]$/g, ""));
      }
    } else {
      const num = Number(valStr);
      value = isNaN(num) ? valStr : num;
    }

    currentGroup[key] = value;
  }

  return root;
}
