export type FileKind =
  | "image"
  | "heic"
  | "video"
  | "audio"
  | "csv"
  | "pdf"
  | "text"
  | "office"
  | "archive"
  | "font"
  | "database"
  | "unsupported";

export function getFileKind(file: File): FileKind {
  const mime = file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (ext === "heic" || ext === "heif" || ext === "nef") return "heic";
  if (ext === "svg" || ext === "svgz" || mime === "image/svg+xml") return "image";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (mime === "text/csv" || ext === "csv") return "csv";

  const archiveExts = [
    "zip",
    "7z",
    "7zip",
    "tar",
    "gz",
    "gzip",
    "tgz",
    "tar.gz",
    "bz2",
    "tbz2",
    "tar.bz2",
    "xz",
    "txz",
    "tar.xz",
    "lzma",
    "iso",
    "cab",
    "wim",
  ];
  if (
    archiveExts.includes(ext) ||
    mime.startsWith("application/zip") ||
    mime.startsWith("application/x-7z") ||
    mime.startsWith("application/x-tar") ||
    mime.startsWith("application/gzip") ||
    mime.startsWith("application/x-bzip") ||
    mime.startsWith("application/x-xz") ||
    mime.startsWith("application/x-lzma")
  ) {
    return "archive";
  }

  const databaseExts = ["sqlite", "sqlite3", "db", "db3", "sql"];
  if (databaseExts.includes(ext) || mime.includes("sqlite") || mime.includes("database")) {
    return "database";
  }

  const fontExts = ["ttf", "otf", "woff", "woff2"];
  if (fontExts.includes(ext) || mime.startsWith("font/")) return "font";

  const officeExts = ["docx", "xlsx", "pptx", "odt", "ods", "odp"];
  if (officeExts.includes(ext)) return "office";

  const textExts = [
    "txt",
    "md",
    "markdown",
    "log",
    "json",
    "har",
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
