import {
  IoMusicalNotes,
  IoDocument,
  IoDocumentOutline,
  IoDocumentText,
  IoImage,
  IoArchiveOutline,
} from "react-icons/io5";
import { BsTable } from "react-icons/bs";
import type { FileKind } from "@/utils/fileKind";

export function FileKindIcon({
  kind,
  size = 20,
  className = "text-foreground/60",
}: {
  kind: FileKind;
  size?: number;
  className?: string;
}) {
  switch (kind) {
    case "audio":
      return <IoMusicalNotes size={size} className={className} />;
    case "pdf":
      return <IoDocument size={size} className={className} />;
    case "csv":
      return <BsTable size={size} className={className} />;
    case "text":
      return <IoDocumentText size={size} className={className} />;
    case "office":
      return <IoDocument size={size} className={className} />;
    case "heic":
      return <IoImage size={size} className={className} />;
    case "archive":
      return <IoArchiveOutline size={size} className={className} />;
    case "font":
      return (
        <svg
          stroke="currentColor"
          fill="none"
          strokeWidth="2"
          viewBox="0 0 24 24"
          strokeLinecap="round"
          strokeLinejoin="round"
          height={size}
          width={size}
          className={className}
        >
          <polyline points="4 7 4 4 20 4 20 7" />
          <line x1="9" y1="20" x2="15" y2="20" />
          <line x1="12" y1="4" x2="12" y2="20" />
        </svg>
      );
    case "database":
      return (
        <svg
          stroke="currentColor"
          fill="none"
          strokeWidth="2"
          viewBox="0 0 24 24"
          strokeLinecap="round"
          strokeLinejoin="round"
          height={size}
          width={size}
          className={className}
        >
          <ellipse cx="12" cy="5" rx="9" ry="3" />
          <path d="M3 5V19A9 3 0 0 0 21 19V5" />
          <path d="M3 12A9 3 0 0 0 21 12" />
        </svg>
      );
    default:
      return <IoDocumentOutline size={size} className={className} />;
  }
}
