export type FileKind =
  | "image"
  | "video"
  | "audio"
  | "pdf"
  | "csv"
  | "text"
  | "unsupported"
  | "heic";

export const getFileKindColor = (kind: FileKind): string => {
  switch (kind) {
    case "audio":
      return "bg-purple";
    case "pdf":
      return "bg-red";
    case "csv":
      return "bg-green";
    case "text":
      return "bg-blue";
    default:
      return "bg-orange";
  }
};
