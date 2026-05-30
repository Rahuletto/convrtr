import type {
  ConversionHandler,
  ConversionEdge,
  HandlerInput,
  HandlerOutput,
} from "@/lib/convert/core/types";
import { lookupFormat } from "@/lib/convert/formats";
import { stripExtension } from "@/lib/convert/dataConvert";
import { encodeJson } from "@/lib/convert/encoders/serializers";
import { mapProgressRange, reportIndexProgress } from "@/lib/convert/progress";

const edges: ConversionEdge[] = [
  { from: "sqlite", to: "json", cost: 2.0, handlerId: "sqlite", lossless: true },
  { from: "sqlite", to: "csv", cost: 2.0, handlerId: "sqlite", lossless: true },
];

export const sqliteHandler: ConversionHandler = {
  id: "sqlite",
  label: "SQLite",
  edges,

  async convert(input: HandlerInput): Promise<HandlerOutput> {
    const initSqlJs = (await import("sql.js")).default;
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : typeof self !== "undefined" && self.location
          ? self.location.origin
          : "";
    const SQL = await initSqlJs({
      locateFile: (file) => (origin ? `${origin}/assets/sql-js/${file}` : `/assets/sql-js/${file}`),
    });
    const bytes = new Uint8Array(await input.file.arrayBuffer());
    const db = new SQL.Database(bytes);
    const base = stripExtension(input.file.name);

    const tablesResult = db.exec(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
    );
    const tableNames =
      tablesResult.length > 0 ? tablesResult[0].values.map((r) => String(r[0])) : [];

    if (input.target.id === "json") {
      const data: Record<string, unknown[]> = {};
      const tableProgress = mapProgressRange(input.onProgress, { start: 0, end: 1 });
      for (let ti = 0; ti < tableNames.length; ti++) {
        const table = tableNames[ti];
        const rows = db.exec(`SELECT * FROM "${table}"`);
        if (rows.length === 0) {
          data[table] = [];
          continue;
        }
        const cols = rows[0].columns;
        data[table] = rows[0].values.map((row) => {
          const obj: Record<string, unknown> = {};
          for (let i = 0; i < cols.length; i++) {
            obj[cols[i]] = row[i];
          }
          return obj;
        });
        reportIndexProgress(tableProgress, ti, tableNames.length);
      }
      return {
        blob: new Blob([encodeJson({ kind: "data", value: data })], { type: input.target.mime }),
        filename: `${base}.json`,
        format: lookupFormat("json")!,
      };
    }

    if (input.target.id === "csv") {
      if (tableNames.length === 0) {
        return {
          blob: new Blob([""], { type: "text/csv" }),
          filename: `${base}.csv`,
          format: lookupFormat("csv")!,
        };
      }
      const table = tableNames[0];
      const rows = db.exec(`SELECT * FROM "${table}"`);
      if (rows.length === 0) {
        return {
          blob: new Blob([""], { type: "text/csv" }),
          filename: `${base}.csv`,
          format: lookupFormat("csv")!,
        };
      }
      const cols = rows[0].columns;
      const csvRows = [cols];
      for (const row of rows[0].values) {
        csvRows.push(row.map((v) => String(v ?? "")));
      }
      const { encodeCsv } = await import("@/lib/convert/encoders/serializers");
      return {
        blob: new Blob([encodeCsv({ kind: "tabular", rows: csvRows })], {
          type: input.target.mime,
        }),
        filename: `${base}.csv`,
        format: lookupFormat("csv")!,
      };
    }

    throw new Error(`SQLite handler: unsupported target ${input.target.id}`);
  },
};

export default sqliteHandler;
