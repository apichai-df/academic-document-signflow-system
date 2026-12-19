import type { Metadata } from 'next';
import { IBM_Plex_Mono, Noto_Sans_Thai, Source_Sans_3 } from 'next/font/google';
import './globals.css';

const sourceSans = Source_Sans_3({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-source-sans',
  display: 'swap',
});

const notoSansThai = Noto_Sans_Thai({
  subsets: ['thai'],
  weight: ['400', '600', '700'],
  variable: '--font-noto-sans-thai',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-ibm-plex-mono',
  display: 'swap',
});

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
    <html
      lang="th"
      className={`${sourceSans.variable} ${notoSansThai.variable} ${ibmPlexMono.variable}`}
    >
      <body className="bg-light-surface text-light-on-surface font-body antialiased min-h-screen flex flex-col">
        {children}
      </body>
    </html>
  );
}
