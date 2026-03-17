import { useEffect, useRef, useState } from "react";
import { IoPlay } from "react-icons/io5";

interface VideoThumbnailProps {
  src: string;
  alt: string;
  className?: string;
  iconSize?: number;
}

export default function VideoThumbnail({
  src,
  alt,
  className = "",
  iconSize = 32,
}: VideoThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [thumb, setThumb] = useState<string | null>(null);

  useEffect(() => {
    const video = document.createElement("video");
    video.src = src;
    video.crossOrigin = "anonymous";
    video.muted = true;
    video.preload = "metadata";

    const onSeeked = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(video, 0, 0);
      setThumb(canvas.toDataURL("image/jpeg", 0.8));
      video.removeEventListener("seeked", onSeeked);
    };

    video.addEventListener("seeked", onSeeked);
    video.addEventListener("loadedmetadata", () => {
      video.currentTime = 0.1;
    });

    return () => {
      video.removeEventListener("seeked", onSeeked);
    };
  }, [src]);

  return (
    <div className={`relative ${className}`}>
      <canvas ref={canvasRef} className="hidden" />
      {thumb ? (
        <img
          src={thumb}
          alt={alt}
          className="w-full h-full object-cover rounded-[inherit]"
        />
      ) : (
        <div className="w-full h-full bg-foreground/10 rounded-[inherit]" />
      )}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="bg-foreground/70 rounded-full p-2 flex items-center justify-center">
          <IoPlay size={iconSize} className="text-offwhite" />
        </div>
      </div>
    </div>
  );
}
