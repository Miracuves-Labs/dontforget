import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'DontForget',
  description: 'Ultra-fast reminders, always in sync',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
