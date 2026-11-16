"use client";

import { useState, MouseEvent } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";

const LINHAS = [
  { key: "brioche", nome: "Brioche", src: "/images/linha-brioche.jpg", delay: "0s" },
  { key: "tradicional", nome: "Tradicional", src: "/images/linha-tradicional.jpg", delay: "-11.333s" },
  { key: "gergelim", nome: "Gergelim", src: "/images/linha-gergelim.jpg", delay: "-22.666s" },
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

function OrbitCard({ linha }: { linha: (typeof LINHAS)[number] }) {
  const [preview, setPreview] = useState<{ width: number; height: number } | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const left = useSpring(x, { stiffness: 500, damping: 40 });
  const top = useSpring(y, { stiffness: 500, damping: 40 });

  const handleMouseEnter = (e: MouseEvent<HTMLDivElement>) => {
    const pos = previewPosition(e.clientX, e.clientY);
    x.jump(pos.left);
    y.jump(pos.top);
    left.jump(pos.left);
    top.jump(pos.top);
    setPreview({ width: pos.width, height: pos.height });
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const pos = previewPosition(e.clientX, e.clientY);
    x.set(pos.left);
    y.set(pos.top);
  };

  return (
    <div
      className="absolute left-1/2 top-1/2 z-10 animate-orbit [--orbit-radius:190px] [--orbit-duration:34s] hover:z-20 sm:[--orbit-radius:240px] lg:[--orbit-radius:280px]"
      style={{ animationDelay: linha.delay }}
    >
      <div
        onMouseEnter={handleMouseEnter}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setPreview(null)}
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
            {preview && (
              <motion.div
                key={linha.key}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                style={{ left, top, width: preview.width, height: preview.height }}
                className="pointer-events-none fixed z-[100] overflow-hidden rounded-2xl bg-craft-black-soft shadow-2xl shadow-black/70 ring-2 ring-craft-orange"
              >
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
