import type { Metadata } from 'next';
import './globals.css';
import AppLayout from './components/AppLayout';

export const metadata: Metadata = {
  title: 'SalesQuest',
  description: 'SFA営業支援システム',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <head>
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
        />
        <script src="https://cdn.jsdelivr.net/npm/chart.js" defer></script>
      </head>
      <body>
        <AppLayout>{children}</AppLayout>
      </body>
    </html>
  );
}
