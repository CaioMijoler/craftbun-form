"use client";

import { useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";

const LINHAS = [
  { key: "brioche", nome: "Brioche", src: "/images/linha-brioche.jpg", delay: "0s" },
  { key: "tradicional", nome: "Tradicional", src: "/images/linha-tradicional.jpg", delay: "-8.5s" },
  { key: "gergelim", nome: "Gergelim", src: "/images/linha-gergelim.jpg", delay: "-17s" },
  { key: "australiano", nome: "Australiano", src: "/images/linha-australiano.jpg", delay: "-25.5s" },
];

export default function ProductLines() {
  return (
    <section
      id="linhas-pao"
      className="relative overflow-hidden bg-craft-black py-24"
    >
      <div className="bg-grain pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-6xl px-5 text-center">
        <span className="text-sm font-semibold uppercase tracking-widest text-craft-orange">
          Nosso catálogo
        </span>
        <h2 className="text-display mt-3 text-4xl text-craft-cream sm:text-5xl">
          As quatro linhas de pão Craft Bun
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-craft-cream-dim">
          Tradicional, Brioche, Gergelim e Australiano — cada uma pensada para um tipo de
          operação, sempre fatiada, macia por dentro e assada no ponto certo.
        </p>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.7 }}
          className="relative mx-auto mt-24 h-[620px] w-full max-w-xl sm:mt-28 sm:h-[780px] lg:h-[920px]"
        >
          <div className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-craft-orange/40 bg-craft-black-soft shadow-xl shadow-black/50 sm:h-24 sm:w-24">
            <div className="relative h-10 w-10 overflow-hidden rounded-full sm:h-12 sm:w-12">
              <Image
                src="/images/logo-craftbun.jpg"
                alt="Craft Bun"
                fill
                className="object-cover object-top scale-125"
              />
            </div>
          </div>

          {LINHAS.map((linha) => (
            <OrbitCard key={linha.key} linha={linha} />
          ))}
        </motion.div>
      </div>
    </section>
  );
}

const PREVIEW_MAX_HEIGHT = 780;
const PREVIEW_ASPECT = 896 / 1195;
const CURSOR_OFFSET = 24;
const VIEWPORT_MARGIN = 12;

function previewPosition(clientX: number, clientY: number) {
  const height = Math.min(PREVIEW_MAX_HEIGHT, window.innerHeight - VIEWPORT_MARGIN * 2);
  const width = height * PREVIEW_ASPECT;

  let left = clientX + CURSOR_OFFSET;
  if (left + width > window.innerWidth - VIEWPORT_MARGIN) {
    left = clientX - CURSOR_OFFSET - width;
  }
  const top = Math.min(
    Math.max(clientY - height / 2, VIEWPORT_MARGIN),
    window.innerHeight - height - VIEWPORT_MARGIN,
  );

  return { left, top, width, height };
}

// Toque (celular/tablet): prévia centralizada e menor, ocupando no máximo 82% da largura e 70% da altura.
function centeredPreview() {
  const width = Math.min(window.innerWidth * 0.82, window.innerHeight * 0.7 * PREVIEW_ASPECT, 420);
  const height = width / PREVIEW_ASPECT;
  return {
    left: (window.innerWidth - width) / 2,
    top: (window.innerHeight - height) / 2,
    width,
    height,
  };
}

type Preview = { modo: "cursor" | "centro"; width: number; height: number };

function OrbitCard({ linha }: { linha: (typeof LINHAS)[number] }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const left = useSpring(x, { stiffness: 500, damping: 40 });
  const top = useSpring(y, { stiffness: 500, damping: 40 });

  const abrir = (modo: Preview["modo"], pos: { left: number; top: number; width: number; height: number }) => {
    x.jump(pos.left);
    y.jump(pos.top);
    left.jump(pos.left);
    top.jump(pos.top);
    setPreview({ modo, width: pos.width, height: pos.height });
  };

  // Mouse: a prévia ampliada segue o cursor.
  const handlePointerEnter = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    abrir("cursor", previewPosition(e.clientX, e.clientY));
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || preview?.modo !== "cursor") return;
    const pos = previewPosition(e.clientX, e.clientY);
    x.set(pos.left);
    y.set(pos.top);
  };

  const handlePointerLeave = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") setPreview(null);
  };

  // Toque: abre centralizada; outro toque fecha. (onClick não dispara ao rolar a página com o dedo.)
  const ultimoPonteiro = useRef<string>("mouse");
  const handleClick = () => {
    if (ultimoPonteiro.current === "mouse") return;
    abrir("centro", centeredPreview());
  };

  const centro = preview?.modo === "centro";

  return (
    <div
      className="absolute left-1/2 top-1/2 z-10 animate-orbit [--orbit-radius:190px] [--orbit-duration:34s] hover:z-20 sm:[--orbit-radius:240px] lg:[--orbit-radius:300px]"
      style={{ animationDelay: linha.delay }}
    >
      <div
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerDown={(e) => (ultimoPonteiro.current = e.pointerType)}
        onClick={handleClick}
        className="relative aspect-[6/5] w-48 cursor-zoom-in overflow-hidden rounded-xl bg-craft-black-soft shadow-lg shadow-black/50 ring-1 ring-craft-orange/30 transition-shadow duration-300 hover:shadow-2xl hover:shadow-craft-orange/30 hover:ring-craft-orange sm:w-64 lg:w-80"
      >
        <Image
          src={linha.src}
          alt={`Linha ${linha.nome} — pão hambúrguer Craft Bun`}
          fill
          className="object-cover object-[center_21%]"
          sizes="(min-width: 1024px) 320px, (min-width: 640px) 256px, 192px"
        />
      </div>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {centro && (
              <motion.div
                key={`${linha.key}-fundo`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setPreview(null)}
                className="fixed inset-0 z-[99] bg-black/75 backdrop-blur-sm"
              />
            )}
            {preview && (
              <motion.div
                key={linha.key}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                style={{ left, top, width: preview.width, height: preview.height }}
                onClick={centro ? () => setPreview(null) : undefined}
                className={`fixed z-[100] overflow-hidden rounded-2xl bg-craft-black-soft shadow-2xl shadow-black/70 ring-2 ring-craft-orange ${
                  centro ? "cursor-pointer" : "pointer-events-none"
                }`}
              >
                {centro && (
                  <span
                    aria-hidden
                    className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-lg leading-none text-craft-cream"
                  >
                    ×
                  </span>
                )}
                <Image
                  src={linha.src}
                  alt=""
                  fill
                  className="object-cover"
                  sizes="600px"
                />
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
