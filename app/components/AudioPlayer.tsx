import { useRef, useState, useEffect, useCallback } from "react";
import { IoPlay, IoPause, IoVolumeHigh, IoVolumeMute, IoPulse } from "react-icons/io5";

interface AudioPlayerProps {
  src: string;
  name: string;
}

export default function AudioPlayer({ src, name }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) audio.pause();
    else audio.play();
    setPlaying(!playing);
  }, [playing]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTime = () => setCurrentTime(audio.currentTime);
    const onMeta = () => setDuration(audio.duration);
    const onEnd = () => setPlaying(false);

    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnd);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnd);
    };
  }, []);

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    audio.currentTime = ratio * duration;
  };

  const fmt = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  const progress = duration ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-[500px]">
      <audio ref={audioRef} src={src} preload="metadata" />

      <div className="w-24 h-24 rounded-full bg-foreground flex items-center justify-center">
        <IoPulse size={40} className="text-offwhite" />
      </div>

      <p className="text-lg font-bold truncate max-w-full">{name}</p>

      <div className="flex items-center gap-4 w-full">
        <button
          type="button"
          onClick={toggle}
          className="w-12 h-12 rounded-full bg-foreground text-offwhite flex items-center justify-center cursor-pointer transition-all duration-150 hover:opacity-80"
        >
          {playing ? <IoPause size={22} /> : <IoPlay size={22} />}
        </button>

        <span className="text-sm w-12 text-right tabular-nums">
          {fmt(currentTime)}
        </span>

        <div
          className="flex-1 min-w-[200px] h-2 bg-foreground/20 rounded-full cursor-pointer relative"
          onClick={seek}
        >
          <div
            className="h-full bg-foreground rounded-full transition-[width] duration-100"
            style={{ width: `${progress}%` }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-foreground rounded-full border-2 border-offwhite"
            style={{ left: `calc(${progress}% - 8px)` }}
          />
        </div>

        <span className="text-sm w-12 tabular-nums">
          {duration ? fmt(duration) : "--:--"}
        </span>

        <button
          type="button"
          onClick={() => {
            if (audioRef.current) audioRef.current.muted = !muted;
            setMuted(!muted);
          }}
          className="w-10 h-10 rounded-full border-2 border-foreground flex items-center justify-center bg-transparent cursor-pointer transition-all duration-150 hover:bg-foreground hover:text-offwhite"
        >
          {muted ? <IoVolumeMute size={18} /> : <IoVolumeHigh size={18} />}
        </button>
      </div>
    </div>
  );
}
