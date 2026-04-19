import { Roboto } from "next/font/google";
import "./globals.css";

const bodyFont = Roboto({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["400", "500", "700", "900"],
  display: "swap",
});

const displayFont = Roboto({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "700", "900"],
  display: "swap",
});

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${bodyFont.variable} ${displayFont.variable}`}>{children}</body>
    </html>
  );
}
