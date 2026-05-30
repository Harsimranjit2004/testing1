import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Mic, Square, Trash2 } from "lucide-react";

const MAX_SECONDS = 180; // 3 minutes

interface Props {
  onChange: (blob: Blob | null) => void;
}

export function VoiceRecorder({ onChange }: Props) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => e.data.size > 0 && chunksRef.current.push(e.data);
      mr.onstop = () => {
        const b = new Blob(chunksRef.current, { type: "audio/webm" });
        setBlob(b);
        onChange(b);
        setUrl(URL.createObjectURL(b));
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      mediaRef.current = mr;
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= MAX_SECONDS) { stop(); return MAX_SECONDS; }
          return s + 1;
        });
      }, 1000);
    } catch (err) {
      alert("Microphone access denied or unavailable.");
    }
  };

  const stop = () => {
    mediaRef.current?.stop();
    if (timerRef.current) window.clearInterval(timerRef.current);
    setRecording(false);
  };

  const clear = () => {
    setBlob(null);
    if (url) URL.revokeObjectURL(url);
    setUrl(null);
    setSeconds(0);
    onChange(null);
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div className="space-y-2 rounded-md border border-border bg-card p-3">
      <div className="flex items-center gap-3">
        {!recording && !blob && (
          <Button type="button" variant="outline" size="sm" onClick={start}>
            <Mic className="mr-2 h-4 w-4" /> Record voice message
          </Button>
        )}
        {recording && (
          <Button type="button" variant="destructive" size="sm" onClick={stop}>
            <Square className="mr-2 h-4 w-4" /> Stop
          </Button>
        )}
        {(recording || blob) && (
          <span className="font-mono text-sm text-muted-foreground">
            {mm}:{ss} {recording && "● rec"}
          </span>
        )}
        {blob && !recording && (
          <Button type="button" variant="ghost" size="sm" onClick={clear}>
            <Trash2 className="mr-2 h-4 w-4" /> Discard
          </Button>
        )}
      </div>
      {url && !recording && <audio controls src={url} className="w-full" />}
      <p className="text-xs text-muted-foreground">Up to 3 minutes. Browser microphone required.</p>
    </div>
  );
}
