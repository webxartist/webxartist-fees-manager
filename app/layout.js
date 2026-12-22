import './globals.css';

export const metadata = {
  title: 'WebXArtist Fees & Invoice Manager',
  description: 'Fees, invoices, receipts and payment reminders for WebXArtist Institute & Agency, Mumbra.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
