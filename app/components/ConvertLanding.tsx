import { Link } from "manicjs";
import { ACCEPT } from "@/lib/convert/accept";
import { ConvertBodyTheme } from "@/components/ConvertBodyTheme";
import LandingLayout from "@/components/LandingLayout";

export function ConvertLanding() {
  return (
    <LandingLayout
      title="convrtr"
      description="convert your files to any format locally in your device"
      bgColorClass="bg-green"
      accept={ACCEPT}
      overlayClassName="dotted-noise-green"
      readyLinkUrl="/convert/ready"
      readyLinkLabel="Convert"
      alternateLinkUrl="/compress/ready"
      alternateLinkLabel="Compress"
      alternateLinkBgColorClass="bg-orange"
      themeComponent={<ConvertBodyTheme />}
      extraFooterSlot={
        <Link
          to="/convert/formats"
          className="px-12 py-5 bg-offwhite border-4 border-black text-black font-bold rounded-full transition-all duration-150 ease-out text-xl cursor-pointer hover:scale-[1.02] active:scale-[0.97] lg:absolute lg:bottom-20 lg:right-20 mt-6 lg:mt-0 order-3 lg:order-none"
        >
          Formats
        </Link>
      }
    />
  );
}
