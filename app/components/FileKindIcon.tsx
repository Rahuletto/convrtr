/**
 * Shared file-kind icon component.
 * Single source of truth for mapping FileKind -> React icon.
 */

import {
  IoMusicalNotes,
  IoDocument,
  IoDocumentOutline,
  IoDocumentText,
  IoImage,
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
    default:
      return <IoDocumentOutline size={size} className={className} />;
  }
}
