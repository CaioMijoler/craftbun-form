/**
 * Google Ads / tag do Google (via contêiner GTM).
 * Snippets oficiais gerados no painel do Google Ads.
 */

export const GTM_ID = "GTM-58275N7F";

// Conversão "Enviar formulário de lead".
const CONVERSAO_LEAD = "AW-18609476213/KzbfCIKz7MMdEPWk2KlF";

type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

/** Registra a conversão de lead no Google Ads (chamar só depois do envio dar certo). */
export function reportarConversaoLead() {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", "conversion", {
    send_to: CONVERSAO_LEAD,
    value: 1.0,
    currency: "BRL",
  });
}
