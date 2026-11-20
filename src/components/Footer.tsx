import Image from "next/image";
import { cacheLife } from "next/cache";

// Com cacheComponents, `new Date()` não pode rodar direto na pré-renderização.
// Em cache, o ano é calculado no build e revalidado diariamente.
async function anoAtual() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export default async function Footer() {
  const ano = await anoAtual();

  return (
    <footer className="border-t border-craft-orange/15 bg-craft-black py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-5 text-center">
        <div className="relative h-10 w-10 overflow-hidden rounded-full ring-1 ring-craft-orange/40">
          <Image
            src="/images/logo-craftbun.jpg"
            alt="Craft Bun"
            fill
            className="object-cover object-top scale-125"
          />
        </div>
        <p className="text-sm text-craft-cream-dim">
          Craft Bun — Burger começa pelo pão.
        </p>
        <p className="text-xs text-craft-cream-dim/60">
          © {ano} Craft Bun. Todos os direitos reservados.
          <br />
          CNPJ 10.642.086/0001-00
        </p>
      </div>
    </footer>
  );
}
