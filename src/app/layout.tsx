import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Coilovers.com AI Suspension Assistant - Retell AI Voice Test",
  description: "Speak with our AI assistant to ask about coilovers, suspension fitment, brands, ride height goals, and general product guidance.",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
