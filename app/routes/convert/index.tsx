import { ConvertLanding } from "@/components/ConvertLanding";
import { Metadata } from "@manicjs/seo/metadata";

export default function Convert() {
  return (
    <>
      <Metadata
        title="convrtr | local-first conversion"
        description="Privacy-focused, local-first conversion engine. Convert images, videos, audio, documents, and archives without uploading them to any server."
      />
      <ConvertLanding />
    </>
  );
}
