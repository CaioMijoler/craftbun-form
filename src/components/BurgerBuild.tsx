"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
  type Easing,
  type Transition,
} from "framer-motion";
import { ComboFrente, ComboFundo } from "@/components/ComboExtras";

type Ingrediente = {
  key: string;
  width: number;
  height: number;
  /** posição final (px) da base da imagem dentro da pilha */
  bottom: number;
  /** leves sofrem resistência do ar: caem mais devagar e balançam */
  leve: boolean;
  /** tempo de queda (s) */
  queda: number;
  /** coeficiente de restituição: quanto quica ao bater (0 = nada) */
  restituicao: number;
  /** escala vertical no pico do impacto (menor = amassa mais) */
  amassa: number;
  /** quanto a pilha afunda (px) quando o ingrediente pousa */
  afunda: number;
};

// Camadas de baixo para cima.
const CAMADAS: Ingrediente[] = [
  { key: "bun-bottom", width: 300, height: 75, bottom: 0, leve: false, queda: 0.55, restituicao: 0.2, amassa: 0.86, afunda: 0 },
  { key: "lettuce", width: 300, height: 123, bottom: 38, leve: true, queda: 0.95, restituicao: 0.06, amassa: 0.88, afunda: 2 },
  { key: "tomato", width: 270, height: 128, bottom: 72, leve: false, queda: 0.55, restituicao: 0.14, amassa: 0.87, afunda: 4 },
  { key: "patty", width: 300, height: 72, bottom: 128, leve: false, queda: 0.5, restituicao: 0.12, amassa: 0.8, afunda: 7 },
  { key: "cheese", width: 310, height: 110, bottom: 118, leve: true, queda: 1.0, restituicao: 0.03, amassa: 0.9, afunda: 2 },
  { key: "pickles", width: 260, height: 86, bottom: 188, leve: true, queda: 0.85, restituicao: 0.1, amassa: 0.93, afunda: 1.5 },
  { key: "bun-top", width: 310, height: 104, bottom: 212, leve: false, queda: 0.55, restituicao: 0.2, amassa: 0.84, afunda: 5 },
];

const ALTURA_QUEDA = 560;
const PAUSA_MONTADO = 2400; // ms com o burger pronto antes de recomeçar

// Curvas de posição. Queda livre: y = ½·g·t² — esta bezier é exatamente t².
const QUEDA_LIVRE: Easing = [0.333, 0, 0.667, 0.333];
// Com arrasto: acelera no início e tende à velocidade terminal (quase linear no fim).
const QUEDA_COM_ARRASTO: Easing = [0.3, 0, 0.6, 0.75];
// Subida e descida do quique (desaceleração/aceleração quadráticas).
const SOBE: Easing = [0.333, 0.667, 0.667, 1];
const DESCE: Easing = QUEDA_LIVRE;

/** Converte keyframes em segundos absolutos para o formato `times` (0–1). */
const normalizar = (segundos: number[], total: number) => segundos.map((s) => Math.min(s / total, 1));

function fisica(c: Ingrediente) {
  const g = (2 * ALTURA_QUEDA) / c.queda ** 2;
  // Altura de cada quique cai com e²; tempo de subida = √(2h/g).
  const h1 = c.restituicao ** 2 * ALTURA_QUEDA;
  const h2 = c.restituicao ** 4 * ALTURA_QUEDA;
  const t1 = Math.sqrt((2 * h1) / g);
  const t2 = Math.sqrt((2 * h2) / g);

  const impacto = c.queda;
  const ySeg = [0, impacto, impacto + t1, impacto + 2 * t1, impacto + 2 * t1 + t2, impacto + 2 * t1 + 2 * t2];

  // Amassa no impacto e volta com uma pequena oscilação.
  const k = 1 - c.amassa;
  const squashSeg = [0, impacto - 0.02, impacto + 0.05, impacto + 0.17, impacto + 0.28, impacto + 0.38];
  const duracao = Math.max(ySeg[ySeg.length - 1], squashSeg[squashSeg.length - 1]) + 0.02;

  return { impacto, duracao, h1, h2, yTimes: normalizar(ySeg, duracao), squashTimes: normalizar(squashSeg, duracao), k };
}

const FISICA = CAMADAS.map(fisica);

// Cada ingrediente começa a cair um pouco antes do anterior pousar.
const ATRASOS = CAMADAS.reduce<number[]>((acc, _c, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + FISICA[i - 1].impacto * 0.85);
  return acc;
}, []);

const ULTIMO = CAMADAS.length - 1;
const DURACAO_CICLO = (ATRASOS[ULTIMO] + FISICA[ULTIMO].duracao) * 1000 + PAUSA_MONTADO;

function animacaoQueda(i: number) {
  const c = CAMADAS[i];
  const f = FISICA[i];
  const delay = ATRASOS[i];
  const lado = i % 2 === 0 ? 1 : -1;

  const y = [-ALTURA_QUEDA, 0, -f.h1, 0, -f.h2, 0];
  // Pesados esticam levemente na queda; leves não.
  const estica = c.leve ? 1 : 1.04;
  const scaleY = [estica, estica, 1 - f.k, 1 + f.k * 0.35, 1 - f.k * 0.1, 1];
  const scaleX = [2 - estica, 2 - estica, 1 + f.k * 0.6, 1 - f.k * 0.2, 1 + f.k * 0.05, 1];

  // Balanço durante a queda: leves "folheiam" no ar, pesados só corrigem a inclinação.
  const balancoTimes = normalizar([0, f.impacto * 0.35, f.impacto * 0.7, f.impacto, f.duracao], f.duracao);
  const x = c.leve ? [-36 * lado, 24 * lado, -9 * lado, 0, 0] : [0, 0, 0, 0, 0];
  const rotate = c.leve ? [-14 * lado, 9 * lado, -4 * lado, 0, 0] : [6 * lado, 3 * lado, 1 * lado, -1.2 * lado, 0];

  const transition: Transition = {
    y: { duration: f.duracao, delay, times: [...f.yTimes.slice(0, -1), 1], ease: [c.leve ? QUEDA_COM_ARRASTO : QUEDA_LIVRE, SOBE, DESCE, SOBE, DESCE] },
    scaleY: { duration: f.duracao, delay, times: [...f.squashTimes.slice(0, -1), 1], ease: ["linear", "easeOut", "easeInOut", "easeInOut", "easeOut"] },
    scaleX: { duration: f.duracao, delay, times: [...f.squashTimes.slice(0, -1), 1], ease: ["linear", "easeOut", "easeInOut", "easeInOut", "easeOut"] },
    x: { duration: f.duracao, delay, times: balancoTimes, ease: "easeInOut" },
    rotate: { duration: f.duracao, delay, times: balancoTimes, ease: "easeInOut" },
    opacity: { duration: 0.12, delay },
  };

  return {
    initial: { y: y[0], opacity: 0, x: x[0], rotate: rotate[0], scaleX: scaleX[0], scaleY: scaleY[0] },
    animate: { y, opacity: 1, x, rotate, scaleX, scaleY },
    transition,
  };
}

// A pilha inteira afunda um pouco a cada ingrediente que pousa nela.
function animacaoPilha() {
  const pousos = CAMADAS.map((_, i) => ATRASOS[i] + FISICA[i].impacto);
  const fim = pousos[ULTIMO] + 0.5;
  const ySeg: number[] = [0];
  const tSeg: number[] = [0];
  CAMADAS.forEach((c, i) => {
    if (!c.afunda) return;
    ySeg.push(0, c.afunda, 0);
    tSeg.push(pousos[i], pousos[i] + 0.06, pousos[i] + 0.3);
  });
  ySeg.push(0);
  tSeg.push(fim);
  return { y: ySeg, transition: { duration: fim, times: normalizar(tSeg, fim), ease: "easeOut" } satisfies Transition };
}

const PILHA = animacaoPilha();

export default function BurgerBuild() {
  const ref = useRef<HTMLDivElement>(null);
  const emTela = useInView(ref, { amount: 0.4 });
  const reduzirMovimento = useReducedMotion();
  const [ciclo, setCiclo] = useState(0);

  useEffect(() => {
    if (!emTela || reduzirMovimento) return;
    const id = setInterval(() => setCiclo((c) => c + 1), DURACAO_CICLO);
    return () => clearInterval(id);
  }, [emTela, reduzirMovimento]);

  const animar = emTela && !reduzirMovimento;

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none sticky top-28 hidden h-[560px] items-end justify-center xl:flex"
    >
      {/* sombra no "prato" */}
      <div className="absolute bottom-6 left-1/2 h-8 w-72 -translate-x-1/2 rounded-[50%] bg-black/60 blur-xl" />
      <div className="absolute bottom-0 left-1/2 h-40 w-80 -translate-x-1/2 rounded-full bg-craft-orange/15 blur-3xl" />

      {/* combo: refrigerante atrás do hambúrguer */}
      <ComboFundo />

      <AnimatePresence mode="wait">
        <motion.div
          key={ciclo}
          animate={animar ? { y: PILHA.y } : undefined}
          transition={PILHA.transition}
          exit={{ opacity: 0, y: 30, scale: 0.95, transition: { duration: 0.45 } }}
          className="relative mb-10 h-[320px] w-[310px]"
        >
          {CAMADAS.map((camada, i) => {
            const queda = animacaoQueda(i);
            return (
              <motion.div
                key={camada.key}
                initial={reduzirMovimento ? false : queda.initial}
                animate={animar ? queda.animate : reduzirMovimento ? { opacity: 1 } : undefined}
                transition={queda.transition}
                style={{
                  width: camada.width,
                  height: camada.height,
                  bottom: camada.bottom,
                  marginLeft: -camada.width / 2,
                  zIndex: i,
                  transformOrigin: "50% 100%",
                }}
                className="absolute left-1/2 drop-shadow-[0_8px_10px_rgba(0,0,0,0.45)]"
              >
                <Image
                  src={`/images/burger-build/${camada.key}.png`}
                  alt=""
                  fill
                  sizes="320px"
                  className="object-contain"
                />
              </motion.div>
            );
          })}
        </motion.div>
      </AnimatePresence>

      {/* combo: batata frita na frente do hambúrguer */}
      <ComboFrente />
    </div>
  );
}
