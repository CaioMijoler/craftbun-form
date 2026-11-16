"use client";

import { useRef, type CSSProperties } from "react";
import Image from "next/image";
import { motion, useInView, useReducedMotion, type Easing, type TargetAndTransition, type Transition } from "framer-motion";

/*
 * Refrigerante (atrás do hambúrguer) e batata frita (na frente), formando um combo.
 * A cena é 2D (fotos recortadas), então "iluminação" e "materiais" são simulados:
 *  - luz principal quente vinda da esquerda, oscilando devagar;
 *  - sombras projetadas com a silhueta de cada objeto, que acompanham a luz;
 *  - sombreamento cilíndrico, reflexo especular, gelo e condensação no vidro.
 */

const SODA = { src: "/images/burger-build/soda.png", w: 118, h: 420, centro: 128, base: 74 };
const BATATA = { src: "/images/burger-build/fries.png", w: 300, h: 217, esquerda: -216, base: 0 };

const mascara = (src: string): CSSProperties => ({
  WebkitMaskImage: `url(${src})`,
  maskImage: `url(${src})`,
  WebkitMaskSize: "100% 100%",
  maskSize: "100% 100%",
  WebkitMaskRepeat: "no-repeat",
  maskRepeat: "no-repeat",
});

const RUIDO_GELO =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.4' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1.6 -0.55'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23f)'/%3E%3C/svg%3E\")";

// PRNG determinístico: mesmas gotas no servidor e no cliente (sem erro de hidratação).
function aleatorio(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = aleatorio(7);
const entre = (a: number, b: number) => a + rnd() * (b - a);

const GOTAS_VIDRO = [
  ...Array.from({ length: 60 }, () => ({ x: entre(6, 94), y: entre(26, 97), s: entre(2.2, 6.5) })),
  ...Array.from({ length: 14 }, () => ({ x: entre(36, 64), y: entre(7, 25), s: entre(2, 4.5) })),
];

const GOTAS_ESCORRENDO = [
  { x: 24, y: 30, dist: 210, dur: 7, delay: 0.5 },
  { x: 66, y: 38, dist: 180, dur: 8.5, delay: 3.2 },
  { x: 44, y: 55, dist: 140, dur: 6.5, delay: 5.4 },
  { x: 78, y: 28, dist: 230, dur: 9, delay: 1.8 },
  { x: 33, y: 62, dist: 120, dur: 7.5, delay: 7 },
];

const GOTAS_MESA = Array.from({ length: 10 }, (_, i) => {
  const w = entre(4, 12);
  return { x: entre(-30, 140), y: entre(-10, 12) + (i % 3) * 2, w, h: w * entre(0.38, 0.5) };
});

const VAPOR = [
  { x: 30, y: -6, w: 70, dur: 5.5, delay: 0, dx: -26, op: 0.32 },
  { x: 55, y: 2, w: 54, dur: 6.5, delay: 2.1, dx: 18, op: 0.26 },
  { x: -10, y: 30, w: 60, dur: 7, delay: 1.2, dx: -30, op: 0.18 },
  { x: 70, y: 40, w: 60, dur: 7.5, delay: 3.6, dx: 24, op: 0.16 },
];

// Fios de fumaça sobre as pontas das batatas (posições em % da imagem da batata).
const FUMACA_BATATA = [
  { x: 8, y: 6, w: 22, dur: 5.2, delay: 0, sway: 8, giro: 6, op: 0.61 },
  { x: 20, y: 2, w: 27, dur: 6.4, delay: 1.1, sway: -10, giro: -8, op: 0.53 },
  { x: 31, y: -2, w: 20, dur: 5.6, delay: 2.3, sway: 7, giro: 5, op: 0.65 },
  { x: 42, y: 4, w: 24, dur: 6.8, delay: 0.6, sway: -8, giro: -6, op: 0.49 },
  { x: 14, y: 10, w: 19, dur: 5.9, delay: 3.4, sway: -6, giro: -4, op: 0.46 },
  { x: 36, y: 8, w: 23, dur: 6.1, delay: 4.2, sway: 9, giro: 7, op: 0.57 },
  { x: 25, y: 5, w: 30, dur: 7.2, delay: 2.9, sway: 11, giro: 4, op: 0.38 },
];

// --- Entrada: desliza da direita para a esquerda com atrito ---------------------------------
// Atrito constante = desaceleração constante → posição segue uma curva quadrática de saída.
const ATRITO: Easing = [0.333, 0.667, 0.667, 1];
const DESLIZE = 0.9;
const DISTANCIA = 460;

function entrada(delay: number, inclina: number, comRotacao = true) {
  const initial: TargetAndTransition = { x: DISTANCIA, opacity: 0, rotate: 0 };
  // Enquanto desliza, o atrito na base faz o objeto tombar para frente; ao parar, ele volta e balança.
  const animate: TargetAndTransition = {
    x: 0,
    opacity: 1,
    rotate: comRotacao ? [0, -inclina, -inclina, inclina * 0.5, -inclina * 0.15, 0] : 0,
  };
  const total = DESLIZE + 0.5;
  const transition: Transition = {
    x: { duration: DESLIZE, ease: ATRITO, delay },
    opacity: { duration: 0.25, delay },
    rotate: { duration: total, delay, times: [0, 0.1, DESLIZE / total, (DESLIZE + 0.18) / total, (DESLIZE + 0.34) / total, 1], ease: "easeInOut" },
  };
  return { initial, animate, transition };
}

function useEntradaEmTela() {
  const ref = useRef<HTMLDivElement>(null);
  const emTela = useInView(ref, { once: true, amount: 0.3 });
  const reduzir = useReducedMotion();
  return { ref, ativo: emTela || !!reduzir, reduzir: !!reduzir };
}

function SombraProjetada({ src, blur = 4 }: { src: string; blur?: number }) {
  return (
    <div
      className="animate-luz-sombra absolute inset-0 bg-black"
      style={{ ...mascara(src), filter: `blur(${blur}px)` }}
    />
  );
}

/** Luz, sombras no chão e o refrigerante — tudo que fica atrás do hambúrguer. */
export function ComboFundo() {
  const { ref, ativo, reduzir } = useEntradaEmTela();
  const soda = entrada(0, 6);
  const sombraBatata = entrada(0.12, 0, false);

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0">
      {/* luz principal quente (esquerda) e luz de recorte fria (direita, realça o gelado) */}
      <div className="animate-luz-foco absolute -left-40 bottom-10 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(255,170,90,0.22),transparent_65%)] blur-2xl" />
      <div className="absolute -right-24 bottom-40 h-72 w-56 rounded-full bg-[radial-gradient(circle,rgba(140,200,255,0.14),transparent_70%)] blur-2xl" />

      {/* sombra projetada da batata (no chão, por baixo do hambúrguer) */}
      <motion.div
        initial={reduzir ? false : sombraBatata.initial}
        animate={ativo ? sombraBatata.animate : undefined}
        transition={sombraBatata.transition}
        className="absolute"
        style={{ left: `calc(50% + ${BATATA.esquerda}px)`, bottom: BATATA.base, width: BATATA.w, height: BATATA.h }}
      >
        <SombraProjetada src={BATATA.src} blur={5} />
      </motion.div>

      {/* refrigerante */}
      <motion.div
        initial={reduzir ? false : soda.initial}
        animate={ativo ? soda.animate : undefined}
        transition={soda.transition}
        className="absolute"
        style={{
          left: `calc(50% + ${SODA.centro - SODA.w / 2}px)`,
          bottom: SODA.base,
          width: SODA.w,
          height: SODA.h,
          transformOrigin: "50% 100%",
        }}
      >
        <SombraProjetada src={SODA.src} />

        {/* poça de condensação e gotas na mesa */}
        <div className="absolute -bottom-2 left-1/2 h-5 w-[170%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(ellipse_at_50%_50%,rgba(150,25,20,0.32),rgba(170,210,255,0.12)_55%,transparent_72%)]" />
        <div className="absolute -bottom-0.5 left-[18%] h-[3px] w-[70%] rounded-full bg-white/25 blur-[1px]" />
        {GOTAS_MESA.map((g, i) => (
          <span key={i} className="gota-mesa" style={{ left: g.x, bottom: g.y, width: g.w, height: g.h }} />
        ))}
        {/* oclusão de contato */}
        <div className="absolute -bottom-1 left-1/2 h-3 w-[90%] -translate-x-1/2 rounded-[50%] bg-black/70 blur-[3px]" />

        {/* garrafa + material */}
        <div className="absolute inset-0" style={{ filter: "drop-shadow(0 0 10px rgba(140,200,255,0.22))" }}>
          <Image
            src={SODA.src}
            alt=""
            fill
            sizes="120px"
            className="object-fill"
            style={{ filter: "saturate(1.12) contrast(1.1) brightness(0.97)" }}
          />

          {/* sombreamento cilíndrico do vidro */}
          <div
            className="absolute inset-0 mix-blend-multiply"
            style={{
              ...mascara(SODA.src),
              background:
                "linear-gradient(90deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.05) 22%, transparent 45%, rgba(0,0,0,0.12) 72%, rgba(0,0,0,0.6) 100%)",
            }}
          />

          {/* reflexo especular que acompanha a luz */}
          <div className="absolute inset-0 mix-blend-screen" style={mascara(SODA.src)}>
            <div
              className="animate-luz-especular absolute inset-y-0 left-[20%] w-[16%] blur-[2px]"
              style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.55) 45%, rgba(255,255,255,0.15) 70%, transparent)" }}
            />
            <div
              className="absolute inset-y-0 right-[12%] w-[5%] blur-[1px]"
              style={{ background: "linear-gradient(90deg, transparent, rgba(200,230,255,0.35), transparent)" }}
            />
          </div>

          {/* gelo / embaçado e tom frio no gargalo */}
          <div
            className="absolute inset-0 opacity-[0.13] mix-blend-screen"
            style={{ ...mascara(SODA.src), backgroundImage: RUIDO_GELO, backgroundSize: "200px 200px" }}
          />
          <div
            className="absolute inset-0 mix-blend-screen"
            style={{
              ...mascara(SODA.src),
              background: "linear-gradient(180deg, rgba(190,225,255,0.35) 0%, rgba(190,225,255,0.12) 30%, transparent 55%, rgba(190,225,255,0.08) 100%)",
            }}
          />

          {/* condensação: gotas no vidro + gotas escorrendo */}
          <div className="absolute inset-0" style={mascara(SODA.src)}>
            {GOTAS_VIDRO.map((g, i) => (
              <span
                key={i}
                className="gota"
                style={{ left: `${g.x}%`, top: `${g.y}%`, width: g.s, height: g.s * 1.15 }}
              />
            ))}
            {GOTAS_ESCORRENDO.map((g, i) => (
              <div
                key={i}
                className="animate-escorrer absolute"
                style={
                  {
                    left: `${g.x}%`,
                    top: `${g.y}%`,
                    "--escorre": `${g.dist}px`,
                    "--dur": `${g.dur}s`,
                    animationDelay: `${g.delay}s`,
                  } as CSSProperties
                }
              >
                <div className="absolute bottom-[8px] left-[2.5px] h-7 w-[2px] rounded-full bg-gradient-to-b from-transparent to-white/30" />
                <span className="gota" style={{ position: "relative", display: "block", width: 7, height: 9 }} />
              </div>
            ))}
          </div>
        </div>

        {/* vapor gelado */}
        {VAPOR.map((v, i) => (
          <div
            key={i}
            className="animate-vapor absolute rounded-full bg-white/60 blur-xl"
            style={
              {
                left: `${v.x}%`,
                top: `${v.y}%`,
                width: v.w,
                height: v.w * 0.6,
                "--dur": `${v.dur}s`,
                "--vapor-x": `${v.dx}px`,
                "--vapor-op": v.op,
                animationDelay: `${v.delay}s`,
                opacity: 0,
              } as CSSProperties
            }
          />
        ))}
      </motion.div>
    </div>
  );
}

/** Batata frita — fica na frente do hambúrguer. */
export function ComboFrente() {
  const { ref, ativo, reduzir } = useEntradaEmTela();
  const batata = entrada(0.12, 3);

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0 z-20">
      <motion.div
        initial={reduzir ? false : batata.initial}
        animate={ativo ? batata.animate : undefined}
        transition={batata.transition}
        className="absolute"
        style={{
          left: `calc(50% + ${BATATA.esquerda}px)`,
          bottom: BATATA.base,
          width: BATATA.w,
          height: BATATA.h,
          transformOrigin: "24% 100%",
        }}
      >
        {/* oclusão de contato sob o cesto */}
        <div className="absolute -bottom-1 left-[12%] h-4 w-[50%] rounded-[50%] bg-black/75 blur-[4px]" />

        <Image
          src={BATATA.src}
          alt=""
          fill
          sizes="320px"
          className="object-fill"
          style={{ filter: "saturate(1.15) contrast(1.12) brightness(1.04)" }}
        />

        {/* luz quente da esquerda realçando a crocância */}
        <div
          className="absolute inset-0 mix-blend-screen"
          style={{
            ...mascara(BATATA.src),
            background: "radial-gradient(ellipse at 18% 8%, rgba(255,190,110,0.45), transparent 55%)",
          }}
        />
        {/* lado oposto à luz mais escuro (volume) */}
        <div
          className="absolute inset-0 mix-blend-multiply"
          style={{
            ...mascara(BATATA.src),
            background: "linear-gradient(100deg, transparent 35%, rgba(60,30,10,0.35) 75%)",
          }}
        />

        {/* fumaça leve saindo da batata quente */}
        {FUMACA_BATATA.map((f, i) => (
          <div
            key={i}
            className="fumaca animate-fumaca"
            style={
              {
                left: `${f.x}%`,
                top: `${f.y}%`,
                width: f.w,
                height: f.w * 2.6,
                "--dur": `${f.dur}s`,
                "--sway": `${f.sway}px`,
                "--giro": `${f.giro}deg`,
                "--op": f.op,
                animationDelay: `${f.delay}s`,
              } as CSSProperties
            }
          />
        ))}
      </motion.div>
    </div>
  );
}
