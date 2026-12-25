"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  deleteCinemaProject,
  deleteCinemaTemplate,
  downloadBlob,
  exportProjectFile,
  exportTemplateFile,
  importProjectFile,
  importTemplateFile,
  listCinemaProjects,
  listCinemaTemplates,
  saveCinemaProject,
  saveCinemaTemplate,
} from "@/lib/cinema/storage";
import { composeCinemaTemplate } from "@/lib/cinema/composition";
import { CINEMA_TEMPLATES } from "@/lib/cinema/templates";
import type { CinemaAsset, CinemaProject, CinemaRatio, CinemaScene, CinemaTemplate } from "@/lib/cinema/types";
import { parsePublicWebsiteUrl } from "@/lib/cinema/website-url";

const RATIO_SIZE: Record<CinemaRatio, [number, number]> = {
  "16:9": [1280, 720],
  "9:16": [720, 1280],
  "1:1": [720, 720],
  "4:5": [648, 810],
};

function makeId(): string {
  return crypto.randomUUID();
}

function sceneFromTemplate(scene: CinemaTemplate["scenes"][number]): CinemaScene {
  return { ...scene, id: makeId() };
}

function makeProject(template: CinemaTemplate, name: string): CinemaProject {
  return {
    version: 1,
    id: makeId(),
    name,
    ratio: template.ratio,
    scenes: template.scenes.map(sceneFromTemplate),
    assets: [],
    audioVolume: 0.75,
    updatedAt: Date.now(),
  };
}

function paintScene(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: CinemaScene,
  image: CanvasImageSource | undefined,
  progress: number,
  fontFamily: string,
  alpha = 1,
): void {
  context.save();
  context.globalAlpha = alpha;
  context.fillStyle = scene.background;
  context.fillRect(0, 0, width, height);
  if (image) {
    const source = image as CanvasImageSource & { width: number; height: number };
    const scale = Math.max(width / source.width, height / source.height) * (scene.effect === "zoom-in" ? 1.08 + progress * 0.12 : 1.04);
    const drawWidth = source.width * scale;
    const drawHeight = source.height * scale;
    const horizontal = scene.effect === "pan-left" ? progress : scene.effect === "pan-right" ? 1 - progress : 0.5;
    context.drawImage(image, (width - drawWidth) * horizontal, (height - drawHeight) * (0.48 + progress * 0.04), drawWidth, drawHeight);
  } else {
    const glow = context.createRadialGradient(width * 0.72, height * 0.23, 0, width * 0.72, height * 0.23, Math.max(width, height) * 0.85);
    glow.addColorStop(0, `${scene.accent}42`);
    glow.addColorStop(1, `${scene.background}00`);
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
    context.strokeStyle = `${scene.accent}30`;
    context.lineWidth = Math.max(1, width / 500);
    context.beginPath();
    context.arc(width * 0.76, height * 0.3, Math.min(width, height) * (0.19 + progress * 0.025), 0, Math.PI * 2);
    context.stroke();
  }
  const shade = context.createLinearGradient(0, height * 0.2, 0, height);
  shade.addColorStop(0, "rgba(0,0,0,0.05)");
  shade.addColorStop(0.48, "rgba(0,0,0,0.2)");
  shade.addColorStop(1, "rgba(0,0,0,0.82)");
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);

  context.direction = "rtl";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.shadowColor = "rgba(0,0,0,0.42)";
  context.shadowBlur = height * 0.018;
  context.shadowOffsetY = height * 0.006;
  context.fillStyle = scene.accent;
  context.font = `600 ${Math.max(14, height * 0.026)}px "${fontFamily}", "Noto Sans Arabic", sans-serif`;
  context.fillText(scene.caption, width / 2, height * 0.68, width * 0.83);
  context.fillStyle = "#fff";
  context.font = `700 ${Math.max(24, height * 0.064)}px "${fontFamily}", "Noto Sans Arabic", sans-serif`;
  context.fillText(scene.headline, width / 2, height * 0.78, width * 0.86);
  context.restore();
}

async function loadImageAssets(assets: CinemaAsset[]): Promise<Map<string, ImageBitmap>> {
  const images = new Map<string, ImageBitmap>();
  for (const asset of assets.filter((item) => item.type.startsWith("image/"))) {
    if (typeof createImageBitmap !== "function") throw new Error("هذا المتصفح لا يدعم فك الصور محلياً للمعاينة والتصدير.");
    images.set(asset.id, await createImageBitmap(asset.blob));
  }
  return images;
}

function saveDownload(blob: Blob, name: string): void {
  downloadBlob(blob, name.replace(/[\\/:*?"<>|]/g, "-"));
}

export default function CinemaStudio({ locale }: { locale: string }) {
  const [projects, setProjects] = useState<CinemaProject[]>([]);
  const [templates, setTemplates] = useState<CinemaTemplate[]>(CINEMA_TEMPLATES);
  const [project, setProject] = useState<CinemaProject | null>(null);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [activeSceneId, setActiveSceneId] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [checkedWebsite, setCheckedWebsite] = useState("");
  const [fontPreview, setFontPreview] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cancelExport = useRef(false);
  const currentScene = project?.scenes.find((scene) => scene.id === activeSceneId) ?? project?.scenes[0];
  const currentImage = useMemo(
    () => project?.assets.find((asset) => asset.id === currentScene?.assetId && asset.type.startsWith("image/")),
    [project, currentScene],
  );

  useEffect(() => {
    let live = true;
    Promise.all([listCinemaProjects(), listCinemaTemplates()])
      .then(([savedProjects, savedTemplates]) => {
        if (!live) return;
        setProjects(savedProjects.sort((a, b) => b.updatedAt - a.updatedAt));
        setTemplates([...CINEMA_TEMPLATES, ...savedTemplates]);
      })
      .catch((error: unknown) => {
        if (live) setMessage(error instanceof Error ? error.message : "تعذر تحميل البيانات المحلية.");
      });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!project) return;
    const timer = window.setTimeout(() => {
      const updated = { ...project, updatedAt: Date.now() };
      saveCinemaProject(updated)
        .then(() => setProjects((items) => [updated, ...items.filter((item) => item.id !== updated.id)]))
        .catch((error: unknown) => setMessage(error instanceof Error ? error.message : "تعذر حفظ المشروع محلياً."));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [project]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !project || !currentScene || busy) return;
    const [width, height] = RATIO_SIZE[project.ratio];
    canvas.width = width;
    canvas.height = height;
    let frame = 0;
    let disposed = false;
    let image: ImageBitmap | undefined;
    const asset = project.assets.find((item) => item.id === currentScene.assetId && item.type.startsWith("image/"));
    const paint = (time: number) => {
      if (disposed) return;
      const context = canvas.getContext("2d");
      if (!context) return;
      paintScene(context, width, height, currentScene, image, (time % 5000) / 5000, project.fontFamily ?? "sans-serif");
      frame = requestAnimationFrame(paint);
    };
    const start = async () => {
      if (asset && typeof createImageBitmap === "function") image = await createImageBitmap(asset.blob);
      if (!disposed) frame = requestAnimationFrame(paint);
    };
    start().catch((error: unknown) => setMessage(error instanceof Error ? error.message : "تعذرت معاينة الصورة."));
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      image?.close();
    };
  }, [project, currentScene, busy]);

  useEffect(() => {
    if (!project) return;
    const fontAssets = project.assets.filter((asset) => asset.type.startsWith("font/") || /\.(woff2?|ttf|otf)$/i.test(asset.name));
    let cancelled = false;
    fontAssets.forEach((asset) => {
      const family = asset.name.replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]/gi, "-").slice(0, 50) || `Cinema-${asset.id.slice(0, 8)}`;
      asset.blob.arrayBuffer().then((data) => {
        if (cancelled) return;
        return new FontFace(family, data).load().then((loaded) => { if (!cancelled) document.fonts.add(loaded); });
      }).catch((error: unknown) => {
        if (!cancelled) setMessage(error instanceof Error ? `تعذر تحميل الخط ${asset.name}: ${error.message}` : `تعذر تحميل الخط ${asset.name}.`);
      });
    });
    return () => { cancelled = true; };
  }, [project?.id, project?.assets.length]);

  const updateProject = useCallback((update: (current: CinemaProject) => CinemaProject) => {
    setProject((current) => current ? update(current) : current);
  }, []);

  function startProject(template: CinemaTemplate): void {
    const name = window.prompt("اسم المشروع", template.name);
    if (name === null) return;
    const next = makeProject(template, name.trim() || template.name);
    setEditingTemplateId(template.category === "قوالبي الشخصية" ? template.id : null);
    setProject(next);
    setActiveSceneId(next.scenes[0]?.id ?? "");
    setMessage("يُحفظ المشروع تلقائياً على هذا الجهاز.");
  }

  function createBlankTemplate(): void {
    const blank: CinemaTemplate = {
      version: 1,
      id: "blank-template",
      name: "قالب من الصفر",
      category: "قوالبي",
      description: "ابدأ بمشهد واحد وعدّل النصوص والألوان والحركة.",
      ratio: "16:9",
      scenes: [{ duration: 4, headline: "اكتب عنوانك", caption: "أضف وصفاً قصيراً", background: "#191919", accent: "#ea580c", effect: "zoom-in" }],
    };
    startProject(blank);
  }

  async function addAsset(file: File, kind: "image" | "audio" | "font"): Promise<void> {
    if (!project) return;
    if (kind === "image" && !file.type.startsWith("image/")) throw new Error("اختر ملف صورة مدعوماً.");
    if (kind === "audio" && !file.type.startsWith("audio/")) throw new Error("اختر ملفاً صوتياً مدعوماً.");
    if (kind === "font" && !/\.(woff2?|ttf|otf)$/i.test(file.name)) throw new Error("الخطوط المدعومة: WOFF وWOFF2 وTTF وOTF.");
    const asset: CinemaAsset = { id: makeId(), name: file.name, type: file.type || (kind === "font" ? "font/local" : `${kind}/local`), blob: file };
    updateProject((current) => ({
      ...current,
      assets: [...current.assets, asset],
      ...(kind === "image" && currentScene ? {
        scenes: current.scenes.map((scene) => scene.id === currentScene.id ? { ...scene, assetId: asset.id } : scene),
      } : {}),
      ...(kind === "audio" ? { audioAssetId: asset.id } : {}),
      ...(kind === "font" ? { fontFamily: file.name.replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]/gi, "-").slice(0, 50) || `Cinema-${asset.id.slice(0, 8)}` } : {}),
    }));
    setMessage(`أُضيف "${file.name}" إلى المشروع المحلي.`);
  }

  async function captureWebsite(): Promise<void> {
    if (!project) return;
    if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("التقاط الشاشة غير متاح. ارفع صورة للشاشة كبديل.");
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "browser" }, audio: false });
    try {
      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      await new Promise<void>((resolve) => window.setTimeout(resolve, 300));
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context || !canvas.width || !canvas.height) throw new Error("لم تصل صورة من الشاشة المشتركة. اختر تبويب الموقع ثم أعد المحاولة.");
      context.drawImage(video, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((image) => image ? resolve(image) : reject(new Error("تعذر حفظ لقطة الشاشة.")), "image/png");
      });
      const file = new File([blob], "website-capture.png", { type: "image/png" });
      await addAsset(file, "image");
      setMessage("أُضيفت لقطة الشاشة كمشهد محلي. كرر الالتقاط لكل صفحة تريد عرضها.");
    } finally {
      stream.getTracks().forEach((track) => track.stop());
    }
  }

  async function exportVideo(): Promise<void> {
    if (!project || !project.scenes.length) return;
    const canvas = canvasRef.current;
    if (!canvas) throw new Error("لوحة المعاينة غير جاهزة.");
    if (typeof MediaRecorder === "undefined") throw new Error("تصدير WebM غير متاح في هذا المتصفح.");
    const mimeType = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((type) => MediaRecorder.isTypeSupported(type));
    if (!mimeType || !canvas.captureStream) throw new Error("تصدير WebM غير مدعوم في هذا المتصفح. جرّب متصفحاً حديثاً على الحاسوب.");

    setBusy(true);
    setExportProgress(0);
    cancelExport.current = false;
    let audioContext: AudioContext | undefined;
    let audioSource: AudioBufferSourceNode | undefined;
    let images = new Map<string, ImageBitmap>();
    const stream = canvas.captureStream(30);
    try {
      images = await loadImageAssets(project.assets);
      if (project.fontFamily) await document.fonts.load(`16px "${project.fontFamily}"`);
      const audioAsset = project.assets.find((asset) => asset.id === project.audioAssetId);
      if (audioAsset) {
        audioContext = new AudioContext();
        const decoded = await audioContext.decodeAudioData(await audioAsset.blob.arrayBuffer());
        const audioOutput = audioContext.createMediaStreamDestination();
        const gain = audioContext.createGain();
        gain.gain.value = project.audioVolume;
        audioSource = audioContext.createBufferSource();
        audioSource.buffer = decoded;
        audioSource.connect(gain);
        gain.connect(audioOutput);
        audioOutput.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
        await audioContext.resume();
        audioSource.start();
      }

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 });
      const completed = new Promise<Blob>((resolve, reject) => {
        recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
        recorder.onerror = () => reject(new Error("تعذر تسجيل الفيديو في هذا المتصفح."));
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });
      recorder.start(1000);
      const [width, height] = RATIO_SIZE[project.ratio];
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("تعذر بدء لوحة التصدير.");
      const duration = project.scenes.reduce((sum, scene) => sum + scene.duration, 0);
      const startedAt = performance.now();
      let lastReportedProgress = 0;
      while (performance.now() - startedAt < duration * 1000 && !cancelExport.current) {
        const elapsed = (performance.now() - startedAt) / 1000;
        let sceneIndex = 0;
        let sceneStart = 0;
        while (sceneIndex < project.scenes.length - 1 && elapsed >= sceneStart + project.scenes[sceneIndex].duration) {
          sceneStart += project.scenes[sceneIndex].duration;
          sceneIndex++;
        }
        const scene = project.scenes[sceneIndex];
        const localTime = elapsed - sceneStart;
        const image = scene.assetId ? images.get(scene.assetId) : undefined;
        paintScene(context, width, height, scene, image, localTime / scene.duration, project.fontFamily ?? "sans-serif");
        const transitionDuration = Math.min(0.6, scene.duration / 3);
        if (sceneIndex < project.scenes.length - 1 && localTime > scene.duration - transitionDuration) {
          const nextScene = project.scenes[sceneIndex + 1];
          const nextImage = nextScene.assetId ? images.get(nextScene.assetId) : undefined;
          paintScene(context, width, height, nextScene, nextImage, 0, project.fontFamily ?? "sans-serif", (localTime - scene.duration + transitionDuration) / transitionDuration);
        }
        const progress = Math.min(99, Math.round((elapsed / duration) * 100));
        if (progress !== lastReportedProgress) {
          lastReportedProgress = progress;
          setExportProgress(progress);
        }
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
      if (recorder.state !== "inactive") recorder.stop();
      const output = await completed;
      if (cancelExport.current) setMessage("أُلغي التصدير بأمان؛ بقي المشروع محفوظاً محلياً.");
      else {
        saveDownload(output, `${project.name}.webm`);
        setMessage(`اكتمل تصدير ${output.type} (${Math.round(output.size / 1024)} KB).`);
      }
      setExportProgress(100);
    } catch (error) {
      if (cancelExport.current) setMessage("أُلغي التصدير؛ بقي المشروع محفوظاً محلياً.");
      else throw error;
    } finally {
      audioSource?.stop();
      await audioContext?.close();
      stream.getTracks().forEach((track) => track.stop());
      images.forEach((image) => image.close());
      setBusy(false);
    }
  }

  async function importProject(file?: File): Promise<void> {
    if (!file) return;
    const imported = await importProjectFile(file);
    await saveCinemaProject(imported);
    setProject(imported);
    setActiveSceneId(imported.scenes[0]?.id ?? "");
    setProjects((items) => [imported, ...items]);
    setMessage("تم استيراد نسخة المشروع محلياً.");
  }

  async function importTemplate(file?: File): Promise<void> {
    if (!file) return;
    const imported = await importTemplateFile(file);
    await saveCinemaTemplate(imported);
    setTemplates((items) => [...items, imported]);
    setMessage(`تم استيراد القالب "${imported.name}" والتحقق من بنيته.`);
  }

  async function saveAsTemplate(): Promise<void> {
    if (!project) return;
    const name = window.prompt("اسم القالب الشخصي", project.name);
    if (name === null) return;
    const template: CinemaTemplate = {
      version: 1,
      id: editingTemplateId ?? makeId(),
      name: name.trim() || project.name,
      category: "قوالبي الشخصية",
      description: "قالب محلي أنشأته من مشروعك.",
      ratio: project.ratio,
      scenes: project.scenes.map(({ duration, headline, caption, background, accent, effect }) => ({ duration, headline, caption, background, accent, effect })),
    };
    await saveCinemaTemplate(template);
    setTemplates((items) => [...items.filter((item) => item.id !== template.id), template]);
    setMessage(editingTemplateId ? "حُدّث القالب الشخصي على هذا الجهاز." : "حُفظ القالب الشخصي على هذا الجهاز.");
  }

  async function handleWebsiteCheck(): Promise<void> {
    const url = parsePublicWebsiteUrl(websiteUrl);
    setCheckedWebsite(url.toString());
    window.open(url.toString(), "_blank", "noopener,noreferrer");
    setMessage("تحققنا من صيغة الرابط. افتح الموقع في تبويبه، ثم التقط الشاشة هنا؛ لن نطلب الموقع من خادم ولن نرسل ملفاتك.");
  }

  function addScene(): void {
    if (!project) return;
    const scene: CinemaScene = { id: makeId(), duration: 3, headline: "عنوان المشهد الجديد", caption: "أضف وصفاً", background: "#171717", accent: "#ea580c", effect: "zoom-in" };
    updateProject((current) => ({ ...current, scenes: [...current.scenes, scene] }));
    setActiveSceneId(scene.id);
  }

  function moveScene(index: number, offset: -1 | 1): void {
    if (!project) return;
    const target = index + offset;
    if (target < 0 || target >= project.scenes.length) return;
    updateProject((current) => {
      const scenes = [...current.scenes];
      [scenes[index], scenes[target]] = [scenes[target], scenes[index]];
      return { ...current, scenes };
    });
  }

  function updateScene(sceneId: string, patch: Partial<CinemaScene>): void {
    updateProject((current) => ({ ...current, scenes: current.scenes.map((scene) => scene.id === sceneId ? { ...scene, ...patch } : scene) }));
  }

  function reportError(error: unknown): void {
    setMessage(error instanceof Error ? error.message : "تعذرت العملية.");
  }

  return (
    <main className="cinema-studio" dir="rtl">
      <div className="cinema-topline">
        <Link href={`/${locale}/`} className="cinema-back">← العودة إلى المنصة</Link>
        <span className="cinema-brand">AL-BARAA <b>CINEMA ENGINE</b></span>
      </div>

      {!project ? (
        <section className="cinema-library">
          <div className="cinema-heading">
            <p className="cinema-eyebrow">استوديو البراء السينمائي</p>
            <h1>فكرتك، بإخراجك</h1>
            <p>ركّب المشاهد وعدّل النص والصورة والحركة، ثم صدّر إعلاناً محلياً دون رفع ملفاتك.</p>
          </div>
          <div className="cinema-feature-row">
            <button className="cinema-new" onClick={() => startProject(composeCinemaTemplate(CINEMA_TEMPLATES[Math.floor(Math.random() * CINEMA_TEMPLATES.length)]))}>✦ تركيب تصميم جديد</button>
            <button className="cinema-new" onClick={createBlankTemplate}>＋ قالب من الصفر</button>
            <label className="cinema-secondary-button">استيراد قالب JSON<input type="file" accept=".json,application/json" onChange={(event) => importTemplate(event.target.files?.[0]).catch(reportError)} /></label>
            <label className="cinema-secondary-button">استيراد مشروع<input type="file" accept=".json,application/json" onChange={(event) => importProject(event.target.files?.[0]).catch(reportError)} /></label>
          </div>
          <section className="cinema-website" aria-labelledby="website-to-video-title">
            <div>
              <span className="cinema-eyebrow">WEBSITE TO VIDEO</span>
              <h2 id="website-to-video-title">حوّل صفحات موقعك إلى مشاهد</h2>
              <p>افتح الموقع بنفسك، ثم التقط التبويبات التي تملك حق استخدامها. لا نتجاوز تسجيل الدخول أو الحماية، ولا نجلب بيانات الموقع عبر خادم.</p>
            </div>
            <div className="cinema-url-controls">
              <label htmlFor="cinema-website-url">رابط موقعك الإلكتروني</label>
              <input id="cinema-website-url" type="url" placeholder="https://example.com" value={websiteUrl} onChange={(event) => setWebsiteUrl(event.target.value)} />
              <button onClick={() => handleWebsiteCheck().catch(reportError)}>تحقق وافتح الموقع</button>
              {checkedWebsite && <span className="cinema-muted">{checkedWebsite}</span>}
            </div>
          </section>
          <div className="cinema-section-title"><h2>قوالب قابلة للتعديل</h2><span>{templates.length} قوالب</span></div>
          <div className="cinema-template-grid">
            {templates.map((template, index) => (
              <article className="cinema-template-card" key={`${template.id}-${index}`}>
                <button className="cinema-template-open" onClick={() => startProject(template)}>
                  <span className="cinema-poster" style={{ background: `radial-gradient(circle at 72% 25%, ${template.scenes[0].accent}70, transparent 30%), linear-gradient(145deg, ${template.scenes[0].background}, ${template.scenes.at(-1)?.background})` }}>
                    <i style={{ borderColor: template.scenes[0].accent }} />
                    <b>{template.scenes[1]?.headline ?? template.scenes[0].headline}</b>
                    <small>{template.category}</small>
                  </span>
                  <span className="cinema-template-name">{template.name}</span>
                  <span className="cinema-template-description">{template.description}</span>
                </button>
                {template.category === "قوالبي الشخصية" && <div className="cinema-personal-template-actions">
                  <button onClick={() => saveDownload(exportTemplateFile(template), `${template.name}.cinema-template.json`)}>تصدير</button>
                  <button onClick={() => {
                    const duplicate = { ...template, id: makeId(), name: `${template.name} — نسخة` };
                    saveCinemaTemplate(duplicate).then(() => setTemplates((items) => [...items, duplicate])).then(() => setMessage("نُسخت القوالب إلى مكتبتك المحلية.")).catch(reportError);
                  }}>تكرار</button>
                  <button onClick={() => deleteCinemaTemplate(template.id).then(() => setTemplates((items) => items.filter((item) => item.id !== template.id))).catch(reportError)}>حذف</button>
                </div>}
              </article>
            ))}
          </div>
          {projects.length > 0 && (
            <section className="cinema-project-list">
              <div className="cinema-section-title"><h2>مشاريعك على هذا الجهاز</h2><span>{projects.length}</span></div>
              {projects.map((item) => (
                <div className="cinema-saved-project" key={item.id}>
                  <button onClick={() => { setProject(item); setActiveSceneId(item.scenes[0]?.id ?? ""); }}>{item.name}<small>{new Date(item.updatedAt).toLocaleString()}</small></button>
                  <button aria-label={`تصدير نسخة من ${item.name}`} onClick={() => exportProjectFile(item).then((blob) => saveDownload(blob, `${item.name}.cinema.json`)).catch(reportError)}>نسخة احتياطية</button>
                  <button aria-label={`حذف ${item.name}`} onClick={() => deleteCinemaProject(item.id).then(() => setProjects((items) => items.filter((saved) => saved.id !== item.id))).catch(reportError)}>حذف</button>
                </div>
              ))}
            </section>
          )}
          {message && <p className="cinema-status" role="status">{message}</p>}
          <p className="cinema-storage-note">المشاريع والوسائط تُحفظ في تخزين المتصفح على جهازك. تنزيل نسخة احتياطية يحميك من فقدان بيانات المتصفح.</p>
        </section>
      ) : (
        <section className="cinema-editor">
          <header className="cinema-editor-header">
            <div>
              <button className="cinema-back" onClick={() => { setProject(null); setEditingTemplateId(null); }}>← المشاريع والقوالب</button>
              <input aria-label="اسم المشروع" className="cinema-project-name" value={project.name} onChange={(event) => updateProject((current) => ({ ...current, name: event.target.value }))} />
              <p>حفظ تلقائي محلي · {project.scenes.length} مشاهد</p>
            </div>
            <div className="cinema-editor-actions">
              <button onClick={() => saveAsTemplate().catch(reportError)}>حفظ كقالب</button>
              <button onClick={() => exportProjectFile(project).then((blob) => saveDownload(blob, `${project.name}.cinema.json`)).catch(reportError)}>تصدير المشروع</button>
              <button className="cinema-export-button" disabled={busy} onClick={() => exportVideo().catch(reportError)}>{busy ? `تصدير ${exportProgress}%` : "تصدير WebM"}</button>
              {busy && <button onClick={() => { cancelExport.current = true; }}>إلغاء</button>}
            </div>
          </header>
          <div className="cinema-workspace">
            <aside className="cinema-panel cinema-settings">
              <h2>المشهد</h2>
              {currentScene && (
                <>
                  <label>العنوان<input value={currentScene.headline} onChange={(event) => updateScene(currentScene.id, { headline: event.target.value })} /></label>
                  <label>الوصف<input value={currentScene.caption} onChange={(event) => updateScene(currentScene.id, { caption: event.target.value })} /></label>
                  <label>المدة (ثانية)<input type="number" min="0.5" step="0.5" value={currentScene.duration} onChange={(event) => updateScene(currentScene.id, { duration: Math.max(0.5, Number(event.target.value) || 0.5) })} /></label>
                  <label>الحركة<select value={currentScene.effect} onChange={(event) => updateScene(currentScene.id, { effect: event.target.value as CinemaScene["effect"] })}>
                    <option value="zoom-in">تقريب سينمائي</option><option value="pan-left">تحريك لليسار</option><option value="pan-right">تحريك لليمين</option><option value="none">ثابت</option>
                  </select></label>
                  <div className="cinema-color-row"><label>الخلفية<input type="color" value={currentScene.background} onChange={(event) => updateScene(currentScene.id, { background: event.target.value })} /></label><label>لون العنوان<input type="color" value={currentScene.accent} onChange={(event) => updateScene(currentScene.id, { accent: event.target.value })} /></label></div>
                  <label>نسبة الفيديو<select value={project.ratio} onChange={(event) => updateProject((current) => ({ ...current, ratio: event.target.value as CinemaRatio }))}>
                    <option>16:9</option><option>9:16</option><option>1:1</option><option>4:5</option>
                  </select></label>
                  <label className="cinema-file-button">إضافة صورة للمشهد<input type="file" accept="image/*" onChange={(event) => event.target.files?.[0] && addAsset(event.target.files[0], "image").catch(reportError)} /></label>
                  {currentImage && <span className="cinema-muted">الصورة: {currentImage.name}</span>}
                  <label className="cinema-file-button">استيراد خط محلي<input type="file" accept=".woff,.woff2,.ttf,.otf,font/*" onChange={(event) => event.target.files?.[0] && addAsset(event.target.files[0], "font").catch(reportError)} /></label>
                  {project.fontFamily && <label>معاينة الخط<select value={project.fontFamily} onChange={(event) => { updateProject((current) => ({ ...current, fontFamily: event.target.value })); setFontPreview(event.target.value); }}>
                    {project.assets.filter((asset) => /\.(woff2?|ttf|otf)$/i.test(asset.name)).map((font) => {
                      const family = font.name.replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]/gi, "-").slice(0, 50);
                      return <option key={font.id} value={family}>{font.name}</option>;
                    })}
                  </select></label>}
                  {fontPreview && <small className="cinema-font-sample" style={{ fontFamily: `"${fontPreview}", sans-serif` }}>البراء السينمائي · 123 ABC</small>}
                </>
              )}
            </aside>
            <section className="cinema-preview-panel" aria-label="معاينة الإعلان">
              <div className="cinema-preview-top"><span>المعاينة الحية</span><span>{project.ratio} · WebM</span></div>
              <canvas ref={canvasRef} className="cinema-preview-canvas" />
              <div className="cinema-preview-tools">
                <button type="button" className="cinema-file-button" onClick={() => captureWebsite().catch(reportError)}>التقاط صفحة مفتوحة</button>
                <label className="cinema-file-button">إضافة موسيقى محلية<input type="file" accept="audio/*" onChange={(event) => event.target.files?.[0] && addAsset(event.target.files[0], "audio").catch(reportError)} /></label>
                {project.audioAssetId && <label className="cinema-audio-volume">مستوى الموسيقى<input type="range" min="0" max="1" step="0.05" value={project.audioVolume} onChange={(event) => updateProject((current) => ({ ...current, audioVolume: Number(event.target.value) }))} /></label>}
              </div>
              <p className="cinema-muted">WebM يُنتج في الزمن الحقيقي عبر MediaRecorder، وتتوقف الدقة على إمكانيات المتصفح والجهاز.</p>
            </section>
            <aside className="cinema-panel cinema-assets">
              <h2>المواد المحلية</h2>
              <p>الصور والموسيقى والخطوط تبقى في تخزين هذا المتصفح.</p>
              {project.assets.length === 0 && <span className="cinema-muted">لم تُضف مواد بعد.</span>}
              {project.assets.map((asset) => (
                <div className="cinema-asset-row" key={asset.id}>
                  <span title={asset.name}>{asset.type.startsWith("image/") ? "▧" : asset.type.startsWith("audio/") ? "♫" : "Aa"} {asset.name}</span>
                  {asset.type.startsWith("image/") && <button onClick={() => currentScene && updateScene(currentScene.id, { assetId: asset.id })}>استخدم</button>}
                  <button aria-label={`إزالة ${asset.name}`} onClick={() => updateProject((current) => ({
                    ...current,
                    assets: current.assets.filter((item) => item.id !== asset.id),
                    scenes: current.scenes.map((scene) => scene.assetId === asset.id ? { ...scene, assetId: undefined } : scene),
                    audioAssetId: current.audioAssetId === asset.id ? undefined : current.audioAssetId,
                  }))}>×</button>
                </div>
              ))}
            </aside>
          </div>
          <div className="cinema-timeline">
            <div className="cinema-section-title"><h2>السيناريو والـ Timeline</h2><button onClick={addScene}>＋ إضافة مشهد</button></div>
            <div className="cinema-scene-track">
              {project.scenes.map((scene, index) => (
                <article className={`cinema-scene-card ${scene.id === currentScene?.id ? "is-active" : ""}`} key={scene.id}>
                  <button className="cinema-scene-select" onClick={() => setActiveSceneId(scene.id)} style={{ borderColor: scene.accent }}>
                    <small>مشهد {index + 1} · {scene.duration} ث</small><b>{scene.headline || "مشهد بلا عنوان"}</b><span>{scene.caption}</span>
                  </button>
                  <div className="cinema-scene-actions">
                    <button aria-label={`تحريك المشهد ${index + 1} للأعلى`} disabled={!index} onClick={() => moveScene(index, -1)}>↑</button>
                    <button aria-label={`تحريك المشهد ${index + 1} للأسفل`} disabled={index === project.scenes.length - 1} onClick={() => moveScene(index, 1)}>↓</button>
                    <button aria-label={`حذف المشهد ${index + 1}`} disabled={project.scenes.length === 1} onClick={() => {
                      const next = project.scenes.filter((item) => item.id !== scene.id);
                      updateProject((current) => ({ ...current, scenes: next }));
                      if (activeSceneId === scene.id) setActiveSceneId(next[0].id);
                    }}>حذف</button>
                  </div>
                </article>
              ))}
            </div>
          </div>
          {message && <p className="cinema-status" role="status">{message}</p>}
          <p className="cinema-storage-note">لا توجد نسخ احتياطية على خادم. احفظ نسخة المشروع JSON قبل مسح بيانات المتصفح.</p>
        </section>
      )}
    </main>
  );
}
