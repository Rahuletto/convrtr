import type { FileKind } from "./fileKind";

function officeColor(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "docx":
    case "odt":
      return "bg-blue";
    case "xlsx":
    case "ods":
      return "bg-green";
    case "pptx":
    case "odp":
      return "bg-orange";
    default:
      return "bg-orange";
  }
}

export const getFileKindColor = (kind: FileKind, filename?: string): string => {
  switch (kind) {
    case "image":
    case "heic":
      return "bg-orange";
    case "video":
      return "bg-pink";
    case "audio":
      return "bg-purple";
    case "pdf":
      return "bg-blue";
    case "csv":
      return "bg-green";
    case "text":
      return "bg-accent";
    case "office":
      return officeColor(filename ?? "");
    case "archive":
      return "bg-orange";
    case "font":
      return "bg-purple";
    case "database":
      return "bg-accent";
    default:
      return "bg-orange";
  }
};
