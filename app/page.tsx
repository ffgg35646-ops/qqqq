"use client";
import { useRef, useState } from "react";
import { Upload, ScanSearch, MapPin, FileImage, Video, ShieldCheck, Download, LoaderCircle, RotateCcw, Crosshair, Database, Eye, FileSearch, Clock3, HardDrive, Camera, ChevronDown, ExternalLink, AlertTriangle } from "lucide-react";

type Report = {
  file: { name: string; type: string; sizeFormatted: string };
  kind: string;
  metadata: Record<string, any>;
  gps: null | { latitude: number; longitude: number; source: string; certainty: string };
  gpsStatus: string;
  video: any;
  visual: any;
  visualStatus: string;
  limitations: string[];
  error?: string;
};

const labels: Record<string, string> = {
  Make: "الشركة المصنعة", Model: "طراز الجهاز", DateTimeOriginal: "تاريخ الالتقاط",
  CreateDate: "تاريخ الإنشاء", ModifyDate: "تاريخ التعديل", Software: "البرنامج",
  LensModel: "العدسة", FNumber: "فتحة العدسة", ExposureTime: "زمن التعريض",
  ISO: "حساسية ISO", FocalLength: "البعد البؤري", Orientation: "اتجاه الصورة",
  ImageWidth: "عرض الصورة", ImageHeight: "ارتفاع الصورة", MIMEType: "نوع الملف",
  Artist: "المؤلف", Copyright: "حقوق النشر", DocumentName: "اسم المستند",
  GPSAltitude: "الارتفاع", GPSDateStamp: "تاريخ GPS", GPSImgDirection: "اتجاه الكاميرا",
  GPSLatitude: "خط العرض", GPSLongitude: "خط الطول"
};
const nice = (key: string) => labels[key] || key.replace(/([A-Z])/g, " $1").replace(/_/g, " ");
const display = (value: any) => {
  if (value === null || value === undefined || value === "") return "غير متوفر";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  function choose(next: File | null) {
    if (!next) return;
    if (!next.type.startsWith("image/") && !next.type.startsWith("video/")) {
      setError("الملف غير مدعوم. اختر صورة أو فيديو."); return;
    }
    if (next.size > 100 * 1024 * 1024) { setError("حجم الملف أكبر من 100 ميجابايت."); return; }
    setError(""); setReport(null); setFile(next);
    setPreview(URL.createObjectURL(next));
  }

  async function extractFrames(videoFile: File, form: FormData) {
    const url = URL.createObjectURL(videoFile);
    const video = document.createElement("video");
    video.preload = "metadata"; video.muted = true; video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("تعذر قراءة بيانات الفيديو في المتصفح."));
    });
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    form.append("duration", String(duration));
    form.append("width", String(video.videoWidth));
    form.append("height", String(video.videoHeight));
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const count = duration > 0 ? Math.min(8, Math.max(1, Math.ceil(duration / 12))) : 1;
    for (let i = 0; i < count; i++) {
      const time = duration > 0 ? Math.min(Math.max(0.1, duration * ((i + 0.5) / count)), Math.max(0.1, duration - 0.1)) : 0;
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
        video.currentTime = time;
      });
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        form.append("frames", canvas.toDataURL("image/jpeg", 0.78));
      }
    }
    URL.revokeObjectURL(url);
  }

  async function analyze() {
    if (!file) return;
    setBusy(true); setError(""); setReport(null); setProgress(8);
    try {
      const form = new FormData(); form.append("file", file);
      if (file.type.startsWith("video/")) {
        setProgress(18);
        await extractFrames(file, form);
      }
      setProgress(45);
      const response = await fetch("/api/analyze", { method: "POST", body: form });
      setProgress(85);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "فشل التحليل.");
      setReport(data); setProgress(100);
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ أثناء التحليل.");
    } finally { setBusy(false); }
  }

  function downloadReport() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "athar-analysis-report.json"; a.click();
    URL.revokeObjectURL(url);
  }

  const metaEntries = report ? Object.entries(report.metadata || {}).filter(([,v]) => v !== null && v !== "") : [];
  const visual = report?.visual || {};
  const list = (value: any) => Array.isArray(value) ? value : [];

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark"><Crosshair size={23}/></span><span><b>أثَـر</b><small>مختبر تحليل الوسائط الرقمية</small></span></a>
        <div className="top-meta"><span className="secure"><ShieldCheck size={15}/> تحليل محلي للبيانات الوصفية</span><span className="version">MEDIA INTELLIGENCE</span></div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="pulse"/> DIGITAL FORENSICS WORKSPACE</div>
          <h1>كل صورة لها <em>أثر.</em><br/>اكتشف ما وراء الملف.</h1>
          <p>ارفع صورة أو فيديو لتحليل البيانات المخفية، واستخراج إحداثيات GPS إن وُجدت، وفحص المشهد والقرائن البصرية التي قد تساعد في معرفة المكان.</p>
          <div className="hero-points"><span><Database size={16}/> بيانات EXIF وMetadata</span><span><Eye size={16}/> تحليل بصري ذكي</span><span><MapPin size={16}/> قرائن جغرافية</span></div>
        </div>
        <div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="radar"><Crosshair size={72} strokeWidth={1}/><span className="radar-dot"/></div><div className="float-tag tag-a"><MapPin size={14}/> GEO LOCATION</div><div className="float-tag tag-b"><ScanSearch size={14}/> DEEP SCAN</div><div className="art-coord">30° 58' 12.0" N<br/>31° 10' 05.0" E</div></div>
      </section>

      <section className="workspace">
        <div className="section-heading"><div><span className="section-kicker">START INVESTIGATION</span><h2>ابدأ تحليل ملف جديد</h2><p>يدعم الصور والفيديو حتى 100 ميجابايت.</p></div><span className="step-label">01 <i>/</i> UPLOAD</span></div>
        <div className={`upload-panel ${dragging ? "dragging" : ""} ${file ? "has-file" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files?.[0] || null); }}>
          {!file ? <div className="empty-upload">
            <div className="upload-icon"><Upload size={27}/></div>
            <h3>اسحب الملف وأفلته هنا</h3><p>أو اختر ملفاً من جهازك لبدء الفحص</p>
            <button className="primary-btn" onClick={() => inputRef.current?.click()}><Upload size={17}/> اختيار صورة أو فيديو</button>
            <div className="file-types"><span><FileImage size={15}/> JPG · PNG · WEBP · TIFF</span><span><Video size={15}/> MP4 · MOV · WEBM</span></div>
          </div> : <div className="selected-file">
            <div className="preview-box">{file.type.startsWith("video/") ? <video src={preview} controls muted/> : <img src={preview} alt="معاينة الملف"/>}</div>
            <div className="file-info"><span className="section-kicker">SELECTED EVIDENCE</span><h3>{file.name}</h3><p>{file.type} · {(file.size / 1024 / 1024).toFixed(2)} MB</p><div className="file-actions"><button className="primary-btn" onClick={analyze} disabled={busy}>{busy ? <LoaderCircle className="spin" size={17}/> : <ScanSearch size={17}/>} {busy ? "جاري التحليل..." : "ابدأ التحليل العميق"}</button><button className="ghost-btn" onClick={() => {setFile(null);setPreview("");setReport(null);setError("");}} disabled={busy}><RotateCcw size={16}/> تغيير الملف</button></div></div>
          </div>}
          <input ref={inputRef} hidden type="file" accept="image/*,video/*" onChange={(e) => choose(e.target.files?.[0] || null)}/>
        </div>

        {busy && <div className="progress-card"><div className="progress-top"><span><LoaderCircle className="spin" size={16}/> جارٍ فحص الملف واستخراج الأدلة</span><b>{progress}%</b></div><div className="progress-track"><span style={{width: progress + "%"}}/></div><div className="progress-steps"><span>قراءة الملف</span><span>استخراج البيانات</span><span>تحليل المشهد</span><span>تجميع التقرير</span></div></div>}
        {error && <div className="error-box"><AlertTriangle size={18}/>{error}</div>}
      </section>

      {report && <section className="results" id="results">
        <div className="result-heading"><div><span className="section-kicker">INVESTIGATION REPORT</span><h2>نتائج التحليل</h2><p>الملف: {report.file.name}</p></div><button className="export-btn" onClick={downloadReport}><Download size={17}/> تصدير التقرير JSON</button></div>
        <div className="summary-grid">
          <article className="summary-card"><span className="summary-icon"><FileSearch/></span><small>نوع الملف</small><b>{report.kind === "image" ? "صورة" : "فيديو"}</b><span>{report.file.type}</span></article>
          <article className="summary-card"><span className="summary-icon"><HardDrive/></span><small>حجم الملف</small><b>{report.file.sizeFormatted}</b><span>الحجم الأصلي</span></article>
          <article className="summary-card"><span className="summary-icon"><Database/></span><small>حقول Metadata</small><b>{metaEntries.length}</b><span>بيانات تم استخراجها</span></article>
          <article className="summary-card"><span className="summary-icon"><MapPin/></span><small>الموقع الجغرافي</small><b>{report.gps ? "تم العثور عليه" : "غير مضمّن"}</b><span>{report.gps ? "إحداثيات GPS مؤكدة من الملف" : "سنبحث عن قرائن بصرية"}</span></article>
        </div>

        <div className="report-grid">
          <article className="report-card location-card">
            <div className="card-title"><span className="card-icon"><MapPin/></span><div><h3>الموقع الجغرافي</h3><p>GPS والإشارات الجغرافية</p></div></div>
            {report.gps ? <><div className="gps-coords"><div><small>LATITUDE · خط العرض</small><b>{report.gps.latitude.toFixed(6)}</b></div><div><small>LONGITUDE · خط الطول</small><b>{report.gps.longitude.toFixed(6)}</b></div></div><a className="map-link" href={`https://www.google.com/maps?q=${report.gps.latitude},${report.gps.longitude}`} target="_blank" rel="noreferrer"><MapPin size={16}/> فتح الموقع على خرائط Google <ExternalLink size={14}/></a><div className="map-frame"><iframe title="موقع الصورة" src={`https://maps.google.com/maps?q=${report.gps.latitude},${report.gps.longitude}&z=14&output=embed`} loading="lazy"/></div></> : <div className="no-gps"><div className="no-gps-icon"><MapPin size={26}/></div><b>لا توجد إحداثيات GPS داخل الملف</b><p>{report.gpsStatus} {report.visual?.location_candidates?.length ? "تم العثور على مرشحين بصريين بالأسفل، وهي احتمالات وليست موقعاً مؤكداً." : "يمكن أن يساعد التحليل البصري عند تفعيله في استخراج قرائن مثل اللافتات والمعالم."}</p></div>}
          </article>

          <article className="report-card visual-card">
            <div className="card-title"><span className="card-icon"><Eye/></span><div><h3>التحليل البصري</h3><p>فهم محتوى الصورة والمشهد</p></div></div>
            <div className="status-line"><span className={report.visual ? "status-dot good" : "status-dot"}/>{report.visualStatus}</div>
            {visual.summary ? <p className="visual-summary">{visual.summary}</p> : <div className="empty-analysis">يحتاج التحليل البصري إلى ضبط OPENAI_API_KEY في إعدادات النشر. استخراج EXIF وGPS يعمل دون هذا المفتاح.</div>}
            {visual.scene && <div className="detail-block"><h4>وصف المشهد</h4><p>{visual.scene}</p></div>}
            {list(visual.objects).length > 0 && <div className="detail-block"><h4>العناصر الظاهرة</h4><div className="chips">{list(visual.objects).map((v:any,i:number)=><span key={i}>{typeof v === "string" ? v : display(v)}</span>)}</div></div>}
            {list(visual.readable_text).length > 0 && <div className="detail-block"><h4>النصوص واللافتات</h4><ul>{list(visual.readable_text).map((v:any,i:number)=><li key={i}>{typeof v === "string" ? v : display(v)}</li>)}</ul></div>}
          </article>
        </div>

        {list(visual.location_candidates).length > 0 && <article className="report-card candidates-card"><div className="card-title"><span className="card-icon"><Crosshair/></span><div><h3>مرشحو الموقع من التحليل البصري</h3><p>تقديرات تحتاج إلى تحقق مستقل وليست GPS مؤكداً</p></div></div><div className="candidate-list">{list(visual.location_candidates).map((c:any,i:number)=><div className="candidate" key={i}><div><b>{c.place || c.location || "مرشح غير محدد"}</b><p>{c.reason || "لا يوجد تفسير إضافي."}</p></div><span>{Math.round(Number(c.confidence || 0)*100)}% ثقة تقديرية</span></div>)}</div></article>}

        {list(visual.landmarks).length > 0 && <article className="report-card"><div className="card-title"><span className="card-icon"><Crosshair/></span><div><h3>المعالم والقرائن الجغرافية</h3><p>علامات قد تساعد في تضييق نطاق المكان</p></div></div><ul className="plain-list">{list(visual.landmarks).map((v:any,i:number)=><li key={i}>{typeof v === "string" ? v : display(v)}</li>)}</ul>{list(visual.clues).length > 0 && <ul className="plain-list">{list(visual.clues).map((v:any,i:number)=><li key={i}>{typeof v === "string" ? v : display(v)}</li>)}</ul>}</article>}

        {report.video && <article className="report-card"><div className="card-title"><span className="card-icon"><Video/></span><div><h3>بيانات الفيديو</h3><p>معلومات تقنية وعينات الإطارات</p></div></div><div className="metadata-grid">{Object.entries(report.video).map(([k,v])=><div className="metadata-item" key={k}><small>{nice(k)}</small><b>{display(v)}</b></div>)}</div></article>}

        <article className="report-card"><div className="card-title"><span className="card-icon"><Database/></span><div><h3>البيانات الوصفية المستخرجة</h3><p>حقول EXIF وIPTC وXMP المتاحة في الملف</p></div><span className="count-pill">{metaEntries.length} حقل</span></div>{metaEntries.length ? <div className="metadata-grid">{metaEntries.map(([k,v])=><div className="metadata-item" key={k}><small>{nice(k)}</small><b>{display(v)}</b></div>)}</div> : <div className="empty-analysis">لم يتم العثور على بيانات وصفية قابلة للاستخراج.</div>}</article>

        <div className="limitations"><div><ShieldCheck size={18}/><b>حدود وموثوقية التحليل</b></div><ul>{report.limitations.map((v,i)=><li key={i}>{v}</li>)}</ul></div>
      </section>}

      <footer><div className="brand footer-brand"><span className="brand-mark"><Crosshair size={20}/></span><span><b>أثَـر</b><small>مختبر تحليل الوسائط الرقمية</small></span></div><span>تحليل قائم على الأدلة · لا يتم اختلاق بيانات غير موجودة</span></footer>
    </main>
  );
}
