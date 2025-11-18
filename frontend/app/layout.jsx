import '../globals.css';
export const metadata = { title: 'San Antonio Eats', description: 'Discover and review local food spots' };
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

