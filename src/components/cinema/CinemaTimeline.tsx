"use client";

import { useRef } from "react";
import type { CinemaClip, CinemaTrack, CinemaTrackKind } from "@/lib/cinema/types";

type Props = {
  tracks: CinemaTrack[];
  clips: CinemaClip[];
  duration: number;
  playhead: number;
  selectedClipId: string;
  playing: boolean;
  onPlayPause: () => void;
  onSeek: (time: number) => void;
  onAddMedia: (file: File, kind: Exclude<CinemaTrackKind, "text">) => void;
  onAddText: () => void;
  onSelectClip: (id: string) => void;
  onChangeClip: (id: string, patch: Partial<CinemaClip>) => void;
  onTrimClip: (id: string, trim: { start?: number; duration?: number }) => void;
  onMoveClip: (id: string, trackId: string, start: number) => void;
  onToggleMute: (trackId: string) => void;
  onSplitClip: (id: string) => void;
  onMergeClip: (id: string) => void;
  onDeleteClip: (id: string) => void;
};

const PIXELS_PER_SECOND = 72;
const ACCEPTED_VIDEO = "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov";

export default function CinemaTimeline({
  tracks, clips, duration, playhead, selectedClipId, playing, onPlayPause, onSeek,
  onAddMedia, onAddText, onSelectClip, onChangeClip, onMoveClip, onToggleMute,
  onTrimClip, onSplitClip, onMergeClip, onDeleteClip,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const timelineWidth = Math.max(PIXELS_PER_SECOND * duration, 640);
  const rulerInterval = duration < 120 ? 5 : duration < 600 ? 30 : 60;
  const selectedClip = clips.find((clip) => clip.id === selectedClipId);
  const selectedTrack = selectedClip && tracks.find((track) => track.id === selectedClip.trackId);

  function addFile(event: React.ChangeEvent<HTMLInputElement>, kind: Exclude<CinemaTrackKind, "text">): void {
    const file = event.target.files?.[0];
    if (file) onAddMedia(file, kind);
    event.target.value = "";
  }

  function dropClip(event: React.DragEvent<HTMLDivElement>, trackId: string): void {
    event.preventDefault();
    const track = tracks.find((item) => item.id === trackId);
    const file = event.dataTransfer.files[0];
    if (file && track && track.kind !== "text") {
      const compatible = track.kind === "video" ? file.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(file.name)
        : track.kind === "audio" ? file.type.startsWith("audio/")
          : file.type.startsWith("image/");
      if (compatible) onAddMedia(file, track.kind);
      return;
    }
    const clipId = event.dataTransfer.getData("text/cinema-clip");
    if (!clipId || !scrollRef.current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const start = Math.max(0, (event.clientX - bounds.left + scrollRef.current.scrollLeft) / PIXELS_PER_SECOND);
    onMoveClip(clipId, trackId, start);
  }

  return (
    <section className="cinema-timeline cinema-multitrack" aria-label="محرر المسارات">
      <div className="cinema-section-title">
        <div><h2>Timeline متعدد المسارات</h2><small>{duration.toFixed(1)} ثانية · {tracks.length} مسارات</small></div>
        <div className="cinema-timeline-actions">
          <button onClick={onPlayPause}>{playing ? "إيقاف مؤقت" : "تشغيل"}</button>
          <label className="cinema-track-add">＋ فيديو<input type="file" accept={ACCEPTED_VIDEO} onChange={(event) => addFile(event, "video")} /></label>
          <label className="cinema-track-add">＋ صورة<input type="file" accept="image/*" onChange={(event) => addFile(event, "image")} /></label>
          <label className="cinema-track-add">＋ شعار<input type="file" accept="image/*" onChange={(event) => addFile(event, "logo")} /></label>
          <label className="cinema-track-add">＋ صوت<input type="file" accept="audio/*" onChange={(event) => addFile(event, "audio")} /></label>
          <button onClick={onAddText}>＋ نص</button>
        </div>
      </div>
      <div className="cinema-playhead-control">
        <span>{formatTime(playhead)}</span>
        <input aria-label="مؤشر التشغيل" type="range" min="0" max={duration} step="0.01" value={Math.min(playhead, duration)} onChange={(event) => onSeek(Number(event.target.value))} />
        <span>{formatTime(duration)}</span>
      </div>
      <div className="cinema-track-scroller" ref={scrollRef}>
        <div className="cinema-track-ruler" style={{ width: timelineWidth }}>
          {Array.from({ length: Math.ceil(duration / rulerInterval) + 1 }, (_, index) => (
            <button key={index} style={{ left: index * rulerInterval * PIXELS_PER_SECOND }} onClick={() => onSeek(Math.min(index * rulerInterval, duration))}>{index * rulerInterval}s</button>
          ))}
          <i className="cinema-playhead" style={{ left: `${playhead * PIXELS_PER_SECOND}px` }} />
        </div>
        {tracks.map((track) => (
          <div className="cinema-track-row" key={track.id}>
            <div className="cinema-track-label">
              <span><b>{track.kind === "video" ? "▣" : track.kind === "audio" ? "♫" : track.kind === "text" ? "T" : track.kind === "logo" ? "◇" : "▧"}</b>{track.name}</span>
              {(track.kind === "audio" || track.kind === "video") && <button aria-label={`${track.muted ? "إلغاء كتم" : "كتم"} ${track.name}`} onClick={() => onToggleMute(track.id)}>{track.muted ? "◖" : "◗"}</button>}
            </div>
            <div
              className="cinema-track-lane"
              style={{ width: timelineWidth }}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => dropClip(event, track.id)}
            >
              {clips.filter((clip) => clip.trackId === track.id).map((clip) => (
                <button
                  className={`cinema-timeline-clip cinema-clip-${track.kind} ${selectedClipId === clip.id ? "is-selected" : ""}`}
                  draggable
                  key={clip.id}
                  style={{
                    left: clip.start * PIXELS_PER_SECOND,
                    width: Math.max(18, clip.duration * PIXELS_PER_SECOND),
                    opacity: clip.muted ? 0.55 : 1,
                  }}
                  title={`${clip.text ?? track.name} · ${clip.start.toFixed(2)}–${(clip.start + clip.duration).toFixed(2)} ث`}
                  onClick={() => onSelectClip(clip.id)}
                  onDragStart={(event) => event.dataTransfer.setData("text/cinema-clip", clip.id)}
                >
                  <b>{clip.text || clip.assetId?.slice(0, 8) || track.name}</b>
                  <small>{clip.duration.toFixed(1)}s</small>
                </button>
              ))}
              <i className="cinema-playhead" style={{ left: `${playhead * PIXELS_PER_SECOND}px` }} />
            </div>
          </div>
        ))}
      </div>
      {tracks.length === 0 && <p className="cinema-muted">أضف فيديو أو صورة أو نصاً أو مساراً صوتياً لبناء طبقات متزامنة. يمكنك سحب المقاطع إلى مسار آخر.</p>}
      {selectedClip && selectedTrack && (
        <div className="cinema-clip-inspector">
          <b>{selectedTrack.name}</b>
          <label>البداية<input aria-label="بداية المقطع" type="number" min="0" step="0.1" value={selectedClip.start} onChange={(event) => onMoveClip(selectedClip.id, selectedClip.trackId, Math.max(0, Number(event.target.value) || 0))} /></label>
          <label>المدة<input aria-label="مدة المقطع" type="number" min="0.1" step="0.1" value={selectedClip.duration} onChange={(event) => onTrimClip(selectedClip.id, { duration: Math.max(0.1, Number(event.target.value) || 0.1) })} /></label>
          {(selectedTrack.kind === "video") && <>
            <label>قص البداية<input aria-label="قص البداية" type="number" min="0" step="0.1" value={selectedClip.sourceStart ?? 0} onChange={(event) => onChangeClip(selectedClip.id, { sourceStart: Math.max(0, Number(event.target.value) || 0) })} /></label>
            <label>السرعة<input aria-label="سرعة المقطع" type="number" min="0.25" max="4" step="0.25" value={selectedClip.speed ?? 1} onChange={(event) => onChangeClip(selectedClip.id, { speed: Math.max(0.25, Math.min(4, Number(event.target.value) || 1)) })} /></label>
          </>}
          {(selectedTrack.kind === "audio" || selectedTrack.kind === "video") && <>
            <label>الصوت<input aria-label="مستوى صوت المقطع" type="range" min="0" max="1" step="0.05" value={selectedClip.volume ?? 1} onChange={(event) => onChangeClip(selectedClip.id, { volume: Number(event.target.value) })} /></label>
            <label className="cinema-check"><input type="checkbox" checked={!!selectedClip.muted} onChange={(event) => onChangeClip(selectedClip.id, { muted: event.target.checked })} /> كتم المقطع</label>
          </>}
          {(selectedTrack.kind === "image" || selectedTrack.kind === "video" || selectedTrack.kind === "logo") && <>
            <label>الحجم<input aria-label="حجم المقطع" type="range" min="0.1" max="1" step="0.05" value={selectedClip.width ?? 0.8} onChange={(event) => onChangeClip(selectedClip.id, { width: Number(event.target.value), height: Number(event.target.value) })} /></label>
            <label>الموضع الأفقي<input aria-label="الموضع الأفقي" type="range" min="0" max="0.9" step="0.02" value={selectedClip.x ?? 0.1} onChange={(event) => onChangeClip(selectedClip.id, { x: Number(event.target.value) })} /></label>
          </>}
          {selectedTrack.kind === "text" && <>
            <label>النص<input aria-label="نص المقطع" value={selectedClip.text ?? ""} onChange={(event) => onChangeClip(selectedClip.id, { text: event.target.value })} /></label>
            <label>لون النص<input aria-label="لون النص" type="color" value={selectedClip.color ?? "#ffffff"} onChange={(event) => onChangeClip(selectedClip.id, { color: event.target.value })} /></label>
          </>}
          <label>تلاشي الدخول<input aria-label="تلاشي الدخول" type="number" min="0" step="0.1" value={selectedClip.fadeIn ?? 0} onChange={(event) => onChangeClip(selectedClip.id, { fadeIn: Math.max(0, Number(event.target.value) || 0) })} /></label>
          <label>تلاشي الخروج<input aria-label="تلاشي الخروج" type="number" min="0" step="0.1" value={selectedClip.fadeOut ?? 0} onChange={(event) => onChangeClip(selectedClip.id, { fadeOut: Math.max(0, Number(event.target.value) || 0) })} /></label>
          <button disabled={playhead <= selectedClip.start || playhead >= selectedClip.start + selectedClip.duration} onClick={() => onSplitClip(selectedClip.id)}>قص عند المؤشر</button>
          <button onClick={() => onMergeClip(selectedClip.id)}>دمج مع المقطع التالي</button>
          <button onClick={() => onDeleteClip(selectedClip.id)}>حذف المقطع</button>
        </div>
      )}
    </section>
  );
}

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${(seconds % 60).toFixed(1).padStart(4, "0")}`;
}
