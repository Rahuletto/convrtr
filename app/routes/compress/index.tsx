import { COMPRESSIBLE_ACCEPT } from "@/lib/compress/accept";
import LandingLayout from "@/components/LandingLayout";

export default function Compress() {
  return (
    <LandingLayout
      title="comprzr"
      description="compress your files to any extent locally in your device"
      bgColorClass="bg-orange"
      accept={COMPRESSIBLE_ACCEPT}
      overlayClassName="dotted-noise-orange"
      readyLinkUrl="/compress/ready"
      readyLinkLabel="Compress"
      alternateLinkUrl="/convert/ready"
      alternateLinkLabel="Convert"
      alternateLinkBgColorClass="bg-accent"
      themeComponent={
        <style>
          {`body {
            background-color: var(--theme-orange);
          }`}
        </style>
      }
    />
  );
}
