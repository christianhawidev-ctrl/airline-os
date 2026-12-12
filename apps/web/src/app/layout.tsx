import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Aviation OS', description: 'Aviation organisation operations workspace' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
