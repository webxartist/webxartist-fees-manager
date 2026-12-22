import './globals.css';

export const metadata = {
  title: 'WebXArtist Fees & Invoice Manager',
  description: 'Fees, invoices, receipts and payment reminders for WebXArtist Institute & Agency, Mumbra.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#06183a',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
