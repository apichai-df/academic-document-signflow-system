import type { Metadata } from 'next';
import '@fontsource/prompt/500.css';
import '@fontsource/prompt/600.css';
import '@fontsource/noto-sans-thai/400.css';
import '@fontsource/noto-sans-thai/500.css';
import '@fontsource/noto-sans-thai/600.css';
import '@fontsource/ibm-plex-mono/500.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'ระบบตรวจสอบและลงนามเอกสารวิชาการ — ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน',
  description:
    'LSEC Academic DocFlow — ระบบตรวจสอบและลงนามเอกสารวิชาการอิเล็กทรอนิกส์ ศูนย์การศึกษาพิเศษ ประจำจังหวัดลำพูน',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body className="bg-light-surface text-light-on-surface font-body antialiased min-h-screen flex flex-col">
        {children}
      </body>
    </html>
  );
}
