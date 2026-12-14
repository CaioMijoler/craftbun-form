import type { Metadata } from "next";
import { Bebas_Neue, Poppins } from "next/font/google";
import Script from "next/script";
import { GTM_ID } from "@/lib/google-ads";
import "./globals.css";

const bebas = Bebas_Neue({
  variable: "--font-bebas",
  subsets: ["latin"],
  weight: "400",
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Craft Bun | Pães artesanais para food service",
  description:
    "Craft Bun é a linha de pães artesanais para hamburguerias e distribuidoras. Tradicional, Brioche, Gergelim e Australiano em volume de food service. Fale com nosso time comercial.",
  robots: "index, follow",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${bebas.variable} ${poppins.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-craft-black text-craft-cream">
        {children}

        {/* Tag do Google (Google Ads). Só em produção, para testes locais não contarem conversões. */}
        {process.env.NODE_ENV === "production" && (
          <>
            <Script id="google-tag-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('js', new Date());`}
            </Script>
            <Script
              id="google-tag"
              src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`}
              strategy="afterInteractive"
            />
          </>
        )}
      </body>
    </html>
  );
}
