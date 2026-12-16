// web/app/layout.tsx — LEAVE AS-IS (no changes)
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { Barlow, Barlow_Condensed } from "next/font/google";

const b = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-barlow" });
const c = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-cond" });

export const metadata = { title: "HardwareSoftwarePOS" };

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${b.variable} ${c.variable} font-sans`}>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}