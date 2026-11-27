import { NextRequest, NextResponse } from "next/server";
import * as exifr from "exifr";

export const runtime = "nodejs";
export const maxDuration = 60;

function decimal(value: any, ref?: string) {
  if (typeof value === "number") return value;
  if (!Array.isArray(value) || value.length < 3) return null;
  const result = Number(value[0]) + Number(value[1]) / 60 + Number(value[2]) / 3600;
  return ref === "S" || ref === "W" ? -result : result;
}

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "اختر صورة أو فيديو أولاً." }, { status: 400 });
    if (file.size > 100 * 1024 * 1024) return NextResponse.json({ error: "الحد الأقصى لحجم الملف 100 ميجابايت." }, { status: 413 });
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    if (!isImage && !isVideo) return NextResponse.json({ error: "صيغة الملف غير مدعومة." }, { status: 415 });

    const buffer = Buffer.from(await file.arrayBuffer());
    let metadata: Record<string, any> = {};
    if (isImage) {
      try {
        metadata = (await exifr.parse(buffer, { tiff: true, exif: true, gps: true, iptc: true, xmp: true })) || {};
      } catch { metadata = {}; }
    }
    const latitude = metadata.latitude ?? decimal(metadata.GPSLatitude, metadata.GPSLatitudeRef);
    const longitude = metadata.longitude ?? decimal(metadata.GPSLongitude, metadata.GPSLongitudeRef);
    const gps = Number.isFinite(latitude) && Number.isFinite(longitude)
      ? { latitude, longitude, source: "EXIF GPS", certainty: "confirmed" } : null;

    const frames = form.getAll("frames").filter((v): v is string => typeof v === "string").slice(0, 8);
    const videoInfo = {
      duration: form.get("duration") || null,
      width: form.get("width") || null,
      height: form.get("height") || null,
      frameRate: form.get("frameRate") || null
    };

    let visual: any = null;
    let visualStatus = "لم يتم تشغيل التحليل البصري؛ أضف مفتاح خدمة الرؤية لتفعيله.";
    if (process.env.OPENAI_API_KEY && (isImage || frames.length > 0)) {
      const images = isImage
        ? [{ type: "image_url", image_url: { url: `data:${file.type};base64,${buffer.toString("base64")}`, detail: "high" } }]
        : frames.map((url) => ({ type: "image_url", image_url: { url, detail: "high" } }));
      const instruction = "حلل الصورة أو إطارات الفيديو تحليلاً وصفياً وبصرياً. أعد JSON فقط بالمفاتيح: summary (ملخص عربي)، scene (وصف المكان والبيئة)، objects (مصفوفة الأشياء الظاهرة)، readable_text (النصوص واللافتات المقروءة)، landmarks (المعالم المعمارية أو الطبيعية)، clues (قرائن جغرافية مع سببها)، location_candidates (مصفوفة مرشحين محتملين، كل عنصر فيه place وreason وconfidence من 0 إلى 1). لا تخترع إحداثيات ولا تدّع معرفة موقع غير ظاهر. لا تستنتج هوية الأشخاص أو صفاتهم الحساسة. اذكر عدم اليقين بوضوح.";
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: process.env.OPENAI_VISION_MODEL || "gpt-4o-mini",
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: [{ type: "text", text: instruction }, ...images] }]
        }),
        signal: AbortSignal.timeout(50000)
      });
      if (response.ok) {
        const body = await response.json();
        try { visual = JSON.parse(body.choices?.[0]?.message?.content || "{}"); visualStatus = "اكتمل التحليل البصري بالذكاء الاصطناعي."; }
        catch { visual = { summary: body.choices?.[0]?.message?.content || "لم تتوفر نتيجة قابلة للقراءة." }; visualStatus = "وصلت نتيجة نصية من محرك التحليل."; }
      } else {
        visualStatus = "تعذر الاتصال بمحرك التحليل البصري. راجع مفتاح API وإعداداته.";
      }
    }

    const cleanedMetadata = Object.fromEntries(Object.entries(metadata).map(([key, value]) => [
      key, value instanceof Date ? value.toISOString() : value
    ]).filter(([key]) => !/thumbnail|makerNote|iccProfile/i.test(String(key))));
    return NextResponse.json({
      file: { name: file.name, type: file.type, size: file.size, sizeFormatted: (file.size / 1024 / 1024).toFixed(2) + " MB" },
      kind: isImage ? "image" : "video",
      metadata: cleanedMetadata,
      gps,
      gpsStatus: gps ? "تم استخراج إحداثيات GPS من بيانات الملف." : "لم نعثر على إحداثيات GPS مضمّنة في الملف.",
      video: isVideo ? { ...videoInfo, framesAnalyzed: frames.length } : null,
      visual,
      visualStatus,
      limitations: [
        "النتائج البصرية قرائن مساعدة وليست إثباتاً مستقلاً للموقع.",
        "عند غياب GPS لا يمكن ضمان تحديد مكان التصوير؛ المرشحون يحتاجون إلى تحقق خارجي.",
        "قد تحذف تطبيقات المراسلة أو برامج التحرير بيانات EXIF الأصلية."
      ]
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "حدث خطأ غير متوقع أثناء التحليل.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}