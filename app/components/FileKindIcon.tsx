
import {
  IoMusicalNotes,
  IoDocument,
  IoDocumentOutline,
  IoDocumentText,
  IoImage,
  IoArchiveOutline,
  IoColorPalette,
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
      return <IoColorPalette size={size} className={className} />;
    default:
      return <IoDocumentOutline size={size} className={className} />;
  }
}
