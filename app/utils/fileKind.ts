export type FileKind =
  | "image"
  | "heic"
  | "video"
  | "audio"
  | "csv"
  | "pdf"
  | "text"
  | "office"
  | "unsupported";

export function getFileKind(file: File): FileKind {
  const mime = file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (ext === "heic" || ext === "heif" || ext === "nef") return "heic";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (mime === "text/csv" || ext === "csv") return "csv";

  const officeExts = ["docx", "xlsx", "pptx", "odt", "ods", "odp"];
  if (officeExts.includes(ext)) return "office";

  const textExts = [
    "txt",
    "md",
    "markdown",
    "log",
    "json",
    "xml",
    "yaml",
    "yml",
    "toml",
    "ini",
    "cfg",
    "conf",
    "sh",
    "bash",
    "zsh",
    "js",
    "ts",
    "jsx",
    "tsx",
    "css",
    "html",
    "htm",
    "svg",
    "py",
    "rb",
    "go",
    "rs",
    "java",
    "c",
    "cpp",
    "h",
    "hpp",
    "env",
    "gitignore",
    "editorconfig",
  ];
  if (mime.startsWith("text/") || textExts.includes(ext)) return "text";

  return "unsupported";
}
