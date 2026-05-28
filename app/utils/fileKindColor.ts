export type FileKind =
  | "image"
  | "video"
  | "audio"
  | "pdf"
  | "csv"
  | "text"
  | "office"
  | "unsupported"
  | "heic"
  | "archive"
  | "font";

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
    case "audio":
      return "bg-purple";
    case "pdf":
      return "bg-red";
    case "csv":
      return "bg-green";
    case "text":
      return "bg-blue";
    case "office":
      return officeColor(filename ?? "");
    case "archive":
      return "bg-orange";
    case "font":
      return "bg-purple";
    default:
      return "bg-orange";
  }
};
