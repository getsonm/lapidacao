import {useRef, useState} from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import {ArrowUpRight, Eye, RotateCcw} from 'lucide-react';
import type {CustomerMode, Product, QuoteSnapshot} from '../types/catalog';
import {computeProductPriceBrl, formatBrl} from '../utils/format';
import {AnimatedNumber} from './AnimatedNumber';

export const USER_ATTACHMENT_IMAGE = '/assets/aistudio/image_0f1dbca4.png';

interface HotspotItem {
  id: string;
  shortLabel: string;
  title: string;
  spec: string;
  productId: string;
  // Coordinates on the image (%)
  pinX: number;
  pinY: number;
  // Optical camera pan/zoom offsets when focused
  zoomScale: number;
  panX: string;
  panY: string;
  isDiamond?: boolean;
}

const HOTSPOTS: HotspotItem[] = [
  {
    id: 'suisse-1oz',
    shortLabel: '1 oz',
    title: 'Barra Suisse 1 oz Fine Gold',
    spec: 'Au 999.9 · 31,10g · Série 123456 · LBMA',
    productId: 'bullion-bar-1oz',
    pinX: 39,
    pinY: 54,
    zoomScale: 1.65,
    panX: '12%',
    panY: '-4%',
  },
  {
    id: 'metalor-5g',
    shortLabel: '5g',
    title: 'Barra Metalor 5g Fine Gold',
    spec: 'Au 999.9 · Essayeur Fondeur Suíço',
    productId: 'bullion-bar-10g',
    pinX: 56,
    pinY: 54,
    zoomScale: 1.75,
    panX: '-6%',
    panY: '-5%',
  },
  {
    id: 'argor-10g',
    shortLabel: '10g',
    title: 'Barra Argor-Heraeus 10g',
    spec: 'Au 999.9 · 10,00g · Refino Certificado',
    productId: 'bullion-bar-10g',
    pinX: 74,
    pinY: 47,
    zoomScale: 1.68,
    panX: '-20%',
    panY: '3%',
  },
  {
    id: 'diamond-emerald',
    shortLabel: 'Diamante',
    title: 'Diamante Lapidação Esmeralda 2,10 ct',
    spec: 'Cor E · Pureza VVS1 · Certificado IGI',
    productId: 'gem-diamond-emerald-210',
    pinX: 67,
    pinY: 64,
    zoomScale: 1.9,
    panX: '-16%',
    panY: '-14%',
    isDiamond: true,
  },
];

interface HeroBullionShowcaseProps {
  products: Product[];
  quote: QuoteSnapshot;
  customerMode: CustomerMode;
  onInspectProduct: (product: Product) => void;
}

const EASE_OUT_QUINT = [0.23, 1, 0.32, 1] as const;
const CAMERA_SPRING = {type: 'spring' as const, stiffness: 220, damping: 30, mass: 0.9};
const TAB_SPRING = {type: 'spring' as const, stiffness: 460, damping: 38};

export function HeroBullionShowcase({
  products,
  quote,
  customerMode,
  onInspectProduct,
}: HeroBullionShowcaseProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isHovered, setIsHovered] = useState(false);

  // Normalized pointer coordinates (-0.5 to 0.5) without causing React re-renders
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const smoothX = useSpring(pointerX, {stiffness: 180, damping: 26});
  const smoothY = useSpring(pointerY, {stiffness: 180, damping: 26});

  // Subtle physical weight tilt (±2.6 deg max) only when not zoomed into a hotspot
  const tiltY = useTransform(smoothX, [-0.5, 0.5], [-2.6, 2.6]);
  const tiltX = useTransform(smoothY, [-0.5, 0.5], [2.2, -2.2]);

  // Specular morning light sheen tracking pointer position (in %)
  const lightX = useTransform(smoothX, [-0.5, 0.5], [20, 80]);
  const lightY = useTransform(smoothY, [-0.5, 0.5], [15, 75]);
  const specularSheen = useMotionTemplate`radial-gradient(420px circle at ${lightX}% ${lightY}%, rgba(255, 244, 214, 0.24), transparent 65%)`;

  const activeSpot = HOTSPOTS.find((h) => h.id === activeId) ?? null;
  const linkedProduct = activeSpot
    ? products.find((p) => p.id === activeSpot.productId) ?? null
    : null;
  const linkedPrice = linkedProduct
    ? computeProductPriceBrl(linkedProduct, quote, customerMode)
    : null;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReduced || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    pointerX.set(nx);
    pointerY.set(ny);
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={handlePointerLeave}
      className="relative min-h-[340px] w-full overflow-hidden bg-[#18181B] select-none lg:min-h-[460px]"
      style={{perspective: 1100}}
    >
      {/* Architectural Clip-Path + Optical Focus Entrance + 1:1 Pointer Parallax */}
      <motion.div
        initial={
          prefersReduced
            ? {opacity: 0}
            : {
                clipPath: 'inset(6% 6% 6% 6%)',
                opacity: 0.4,
                filter: 'blur(6px)',
              }
        }
        animate={{
          clipPath: 'inset(0% 0% 0% 0%)',
          opacity: 1,
          filter: 'blur(0px)',
        }}
        transition={{duration: 0.78, ease: EASE_OUT_QUINT}}
        style={
          prefersReduced || activeSpot
            ? undefined
            : {
                rotateX: tiltX,
                rotateY: tiltY,
                transformStyle: 'preserve-3d',
              }
        }
        className="relative h-full w-full lg:absolute lg:inset-0"
      >
        {/* Optical Camera Pan/Zoom Container */}
        <motion.div
          animate={
            activeSpot && !prefersReduced
              ? {
                  scale: activeSpot.zoomScale,
                  x: activeSpot.panX,
                  y: activeSpot.panY,
                }
              : {
                  scale: isHovered && !prefersReduced ? 1.045 : 1.03,
                  x: '0%',
                  y: '0%',
                }
          }
          transition={CAMERA_SPRING}
          onClick={() => {
            if (activeSpot) setActiveId(null);
          }}
          className={`relative h-full w-full ${activeSpot ? 'cursor-zoom-out' : ''}`}
        >
          <img
            src={USER_ATTACHMENT_IMAGE}
            alt="Barras de ouro fino 24k 999.9 Suisse 1 oz, Metalor 5g, Argor-Heraeus 10g e diamante lapidação esmeralda sobre travertino"
            referrerPolicy="no-referrer"
            draggable={false}
            className="h-full w-full object-cover"
          />

          {/* Interactive Optical Inspection Reticles (Overview Mode) */}
          {!activeSpot &&
            HOTSPOTS.map((spot) => (
              <button
                key={spot.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveId(spot.id);
                }}
                style={{left: `${spot.pinX}%`, top: `${spot.pinY}%`}}
                aria-label={`Focar em ${spot.title}`}
                className="tactile-btn group absolute -translate-x-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-[#FAF8F5]/75 bg-[#18181B]/55 text-[#FAF8F5] shadow-md backdrop-blur-xs hover:scale-110 hover:border-[#E4C988] hover:bg-[#6B1D2F]/85 cursor-pointer"
              >
                <span className="font-mono text-[10px] font-medium tracking-tight">
                  {spot.isDiamond ? '◆' : '+'}
                </span>
              </button>
            ))}

          {/* Subtle Optical Prism Caustic on the Diamond when focused */}
          <AnimatePresence>
            {activeSpot?.isDiamond && !prefersReduced && (
              <motion.div
                key="diamond-caustic"
                initial={{opacity: 0, scale: 0.85}}
                animate={{opacity: 0.75, scale: 1}}
                exit={{opacity: 0, scale: 0.9}}
                transition={{duration: 0.35, ease: EASE_OUT_QUINT}}
                style={{
                  left: `${activeSpot.pinX}%`,
                  top: `${activeSpot.pinY}%`,
                  background:
                    'radial-gradient(circle, rgba(255,255,255,0.65) 0%, rgba(228,201,136,0.22) 38%, transparent 70%)',
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-24 w-24 rounded-full mix-blend-screen"
              />
            )}
          </AnimatePresence>
        </motion.div>

        {/* Pointer-tracked Specular Sunlight Sheen over Gold & Travertine */}
        {!prefersReduced && (
          <motion.div
            style={{background: specularSheen}}
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          />
        )}
      </motion.div>

      {/* Measured Bottom Scrim for WCAG AA Contrast */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />

      {/* Focused Piece Spec & Quick Inspect Card */}
      <AnimatePresence mode="wait">
        {activeSpot && (
          <motion.div
            key={activeSpot.id}
            initial={{opacity: 0, y: 10, filter: 'blur(4px)'}}
            animate={{opacity: 1, y: 0, filter: 'blur(0px)'}}
            exit={{opacity: 0, y: 6, filter: 'blur(4px)'}}
            transition={{duration: 0.22, ease: EASE_OUT_QUINT}}
            className="absolute left-4 right-4 bottom-16 z-20 rounded-xl border border-white/15 bg-[#121214]/85 p-4 text-[#FAF8F5] shadow-xl backdrop-blur-md sm:left-5 sm:right-auto sm:w-88"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] text-[#E4C988]">{activeSpot.spec}</p>
                <h3 className="mt-0.5 text-sm font-semibold text-[#FAF8F5]">
                  {activeSpot.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveId(null)}
                aria-label="Voltar à visão geral"
                className="tactile-btn inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/15 text-[#FAF8F5]/80 hover:bg-white/10 hover:text-[#FAF8F5] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {linkedProduct && linkedPrice !== null && (
              <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/15 pt-3">
                <div>
                  <span className="block text-[10px] text-white/65">
                    {customerMode === 'B2B' ? 'Referência B2B' : 'Cotação Atual'}
                  </span>
                  <span className="font-mono text-sm font-semibold text-[#FAF8F5] tabular-nums">
                    <AnimatedNumber value={linkedPrice} formatter={formatBrl} />
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onInspectProduct(linkedProduct)}
                  className="tactile-btn inline-flex items-center gap-1.5 rounded-lg bg-[#6B1D2F] px-3 py-1.5 text-xs font-medium text-[#FAF8F5] hover:bg-[#541524] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Inspecionar</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Interactive Inspection Bar (shared layoutId) */}
      <div className="absolute inset-x-4 bottom-3 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#121214]/75 p-1 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setActiveId(null)}
            className={`tactile-btn relative inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              activeId === null ? 'text-[#18181B]' : 'text-[#FAF8F5]/80 hover:text-[#FAF8F5]'
            }`}
          >
            {activeId === null && (
              <motion.span
                layoutId="hero-hotspot-pill"
                transition={TAB_SPRING}
                className="absolute inset-0 rounded-md bg-[#FAF8F5]"
              />
            )}
            <Eye className="relative z-10 h-3 w-3" aria-hidden="true" />
            <span className="relative z-10">Conjunto</span>
          </button>

          {HOTSPOTS.map((spot) => {
            const active = activeId === spot.id;
            return (
              <button
                key={spot.id}
                type="button"
                onClick={() => setActiveId(spot.id)}
                className={`tactile-btn relative rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-[#FAF8F5]' : 'text-[#FAF8F5]/80 hover:text-[#FAF8F5]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="hero-hotspot-pill"
                    transition={TAB_SPRING}
                    className="absolute inset-0 rounded-md bg-[#6B1D2F]"
                  />
                )}
                <span className="relative z-10">{spot.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
