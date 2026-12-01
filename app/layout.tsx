import "./globals.css";
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'LUGHA QUEST 2026', description: 'Arabic Language Day Competition Portal' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
