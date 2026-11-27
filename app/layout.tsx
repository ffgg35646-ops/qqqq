import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "أثر | مختبر تحليل الصور والفيديو",
  description: "استخراج بيانات الصور والفيديو وتحليل الأدلة البصرية والقرائن الجغرافية."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}