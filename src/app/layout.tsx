import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { QueryProvider } from "@/components/providers/query-provider";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Synapse — Brain MRI Research",
    template: "%s | Synapse",
  },
  description: "A research workspace for organizing brain MRI scans and exploring available machine-learning analysis.",
  keywords: ["brain MRI", "medical imaging research", "machine learning", "MRI analysis"],
  authors: [{ name: "Synapse" }],
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Synapse",
    title: "Synapse — Brain MRI Research",
    description: "A research workspace for brain MRI imaging and machine-learning analysis.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`} suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans antialiased">
        <QueryProvider>
          {children}
        </QueryProvider>
        <Toaster
          position="bottom-right"
          toastOptions={{
            className: "border border-border bg-card text-card-foreground",
          }}
        />
      </body>
    </html>
  );
}
