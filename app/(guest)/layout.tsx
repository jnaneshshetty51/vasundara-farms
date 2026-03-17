export const metadata = {
  title: "Guest Portal",
  description: "Your stay, your way.",
};

export default function GuestLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 min-h-screen font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
