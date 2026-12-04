import {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  X,
  ZoomIn,
  RotateCw,
  Ruler,
  ShieldCheck,
  FileCheck2,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import type {CustomerMode, Product, QuoteSnapshot} from '../types/catalog';
import {categoryLabel, computeProductPriceBrl, formatBrl} from '../utils/format';
import {AnimatedNumber} from './AnimatedNumber';

interface ProductDetailModalProps {
  product: Product | null;
  quote: QuoteSnapshot;
  customerMode: CustomerMode;
  onClose: () => void;
  onAddToCart: (product: Product, ringSize?: number) => void;
  onBuyNow: (product: Product, ringSize?: number) => void;
}

type InspectionMode = 'zoom' | '360' | 'scale';

const SKIN_TONES = [
  {id: 'claro', label: 'Claro', hex: '#F1D4BE'},
  {id: 'medio', label: 'Médio', hex: '#D8A984'},
  {id: 'bronzeado', label: 'Dourado', hex: '#B47D54'},
  {id: 'retinto', label: 'Retinto', hex: '#744830'},
];

const TAB_SPRING = {type: 'spring' as const, stiffness: 460, damping: 38};
const MODAL_EASE = [0.23, 1, 0.32, 1] as const;

export function ProductDetailModal({
  product,
  quote,
  customerMode,
  onClose,
  onAddToCart,
  onBuyNow,
}: ProductDetailModalProps) {
  const [inspectionMode, setInspectionMode] = useState<InspectionMode>('zoom');
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomPos, setZoomPos] = useState({x: 50, y: 50});
  const [angle360, setAngle360] = useState(18);
  const [autoSpin, setAutoSpin] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartX, setDragStartX] = useState(0);
  const [ringSize, setRingSize] = useState(16);
  const [skinTone, setSkinTone] = useState(SKIN_TONES[1]);
  const [showCertificateDetail, setShowCertificateDetail] = useState(false);

  useEffect(() => {
    setInspectionMode('zoom');
    setZoomActive(false);
    setAngle360(18);
    setAutoSpin(false);
    setShowCertificateDetail(false);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  useEffect(() => {
    if (!autoSpin || inspectionMode !== '360') return;
    const timer = setInterval(() => {
      setAngle360((prev) => (prev + 2.5) % 360);
    }, 45);
    return () => clearInterval(timer);
  }, [autoSpin, inspectionMode]);

  const price = product ? computeProductPriceBrl(product, quote, customerMode) : 0;
  const isRing = product ? product.id.includes('solitaire') || product.id.includes('ali') : false;

  const pxPerMm = 3.8;
  const itemW = product ? Math.min(260, Math.max(22, product.dimensionsMm.width * pxPerMm)) : 40;
  const itemH = product ? Math.min(180, Math.max(22, product.dimensionsMm.height * pxPerMm)) : 40;
  const coinPx = 27 * pxPerMm;

  return (
    <AnimatePresence>
      {product && (
        <motion.div
          key="product-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Detalhes de ${product.name}`}
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.2, ease: MODAL_EASE}}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#121214]/70 p-4 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            key={product.id}
            initial={{opacity: 0, scale: 0.96, y: 10}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.97, y: 6}}
            transition={{duration: 0.24, ease: MODAL_EASE}}
            className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-[#E7E1D8] bg-[#FAF8F5] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela de detalhes"
              className="tactile-btn absolute right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E7E1D8] bg-[#FFFFFF] text-[#18181B] hover:bg-[#F3EFE9] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left: Immersive Gallery */}
              <div className="border-b border-[#E7E1D8] bg-[#F3EFE9]/60 p-6 lg:col-span-7 lg:border-b-0 lg:border-r">
                {/* Mode Switcher with layoutId */}
                <div className="mb-4 flex flex-wrap items-center gap-1.5 rounded-lg bg-[#EAE3D8] p-1 w-fit">
                  {(
                    [
                      {id: 'zoom', label: 'Zoom Alta Resolução', Icon: ZoomIn},
                      {id: '360', label: 'Visão 360°', Icon: RotateCw},
                      {id: 'scale', label: 'Escala Real', Icon: Ruler},
                    ] as const
                  ).map(({id, label, Icon}) => {
                    const active = inspectionMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setInspectionMode(id)}
                        className={`tactile-btn relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          active ? 'text-[#18181B]' : 'text-[#52525B] hover:text-[#18181B]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="inspection-mode-pill"
                            transition={TAB_SPRING}
                            className="absolute inset-0 rounded-md bg-[#FFFFFF] shadow-xs"
                          />
                        )}
                        <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                        <span className="relative z-10">{label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Viewport Frame with clean crossfade */}
                <AnimatePresence mode="wait">
                  {inspectionMode === 'zoom' && (
                    <motion.div
                      key="mode-zoom"
                      initial={{opacity: 0}}
                      animate={{opacity: 1}}
                      exit={{opacity: 0}}
                      transition={{duration: 0.16, ease: MODAL_EASE}}
                    >
                      <div
                        onPointerMove={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
                          const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
                          setZoomPos({x, y});
                        }}
                        onClick={() => setZoomActive((prev) => !prev)}
                        className={`relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] ${
                          zoomActive ? 'cursor-zoom-out' : 'cursor-zoom-in'
                        }`}
                      >
                        <img
                          src={product.image}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          style={
                            zoomActive
                              ? {
                                  transform: 'scale(2.35)',
                                  transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`,
                                }
                              : undefined
                          }
                          className={`h-full w-full object-cover transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                            product.imageCropClass ?? ''
                          }`}
                        />
                        {zoomActive && (
                          <div
                            style={{left: `${zoomPos.x}%`, top: `${zoomPos.y}%`}}
                            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-16 w-16 rounded-full border border-[#FAF8F5]/80 ring-1 ring-[#18181B]/30"
                          />
                        )}
                        <div className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-[#18181B]/85 px-3 py-1.5 text-[11px] font-medium text-[#FAF8F5]">
                          {zoomActive
                            ? 'Lupa óptica 2,35x ativa — mova o cursor ou clique para sair'
                            : 'Clique na imagem para ativar inspeção macro 2,35x'}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {inspectionMode === '360' && (
                    <motion.div
                      key="mode-360"
                      initial={{opacity: 0}}
                      animate={{opacity: 1}}
                      exit={{opacity: 0}}
                      transition={{duration: 0.16, ease: MODAL_EASE}}
                      className="space-y-4"
                    >
                      <div
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setIsDragging(true);
                          setDragStartX(e.clientX);
                          setAutoSpin(false);
                        }}
                        onPointerMove={(e) => {
                          if (!isDragging) return;
                          const delta = e.clientX - dragStartX;
                          setDragStartX(e.clientX);
                          setAngle360((prev) => (prev + delta * 0.85 + 360) % 360);
                        }}
                        onPointerUp={(e) => {
                          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                            e.currentTarget.releasePointerCapture(e.pointerId);
                          }
                          setIsDragging(false);
                        }}
                        onPointerCancel={() => setIsDragging(false)}
                        className="relative flex aspect-[4/3] w-full touch-none items-center justify-center overflow-hidden rounded-xl border border-[#E7E1D8] bg-[#18181B] select-none cursor-grab active:cursor-grabbing"
                      >
                        <div
                          style={{
                            transform: `perspective(950px) rotateY(${angle360}deg) rotateX(6deg)`,
                            transformStyle: 'preserve-3d',
                          }}
                          className="relative h-[74%] w-[78%]"
                        >
                          <img
                            src={product.image}
                            alt={`${product.name} ângulo ${Math.round(angle360)} graus`}
                            referrerPolicy="no-referrer"
                            draggable={false}
                            className="h-full w-full rounded-lg object-cover shadow-2xl"
                          />
                          <div
                            style={{
                              background: `linear-gradient(${angle360}deg, transparent 25%, rgba(255,244,214,0.22) 50%, transparent 75%)`,
                            }}
                            className="pointer-events-none absolute inset-0 rounded-lg"
                          />
                        </div>

                        <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-3 rounded-md bg-[#FAF8F5]/90 px-3 py-1.5 text-[11px] font-medium text-[#18181B]">
                          <span>Arraste para girar 360°</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{Math.round(angle360)}°</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <input
                          type="range"
                          min={0}
                          max={359}
                          value={Math.round(angle360)}
                          onChange={(e) => {
                            setAutoSpin(false);
                            setAngle360(Number(e.target.value));
                          }}
                          aria-label="Ângulo de rotação 360 graus"
                          className="flex-1 accent-[#6B1D2F] cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => setAutoSpin((s) => !s)}
                          className={`tactile-btn rounded-lg border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                            autoSpin
                              ? 'border-[#6B1D2F] bg-[#6B1D2F] text-[#FAF8F5]'
                              : 'border-[#E7E1D8] bg-[#FFFFFF] text-[#18181B]'
                          }`}
                        >
                          {autoSpin ? 'Pausar rotação' : 'Rotação contínua'}
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {inspectionMode === 'scale' && (
                    <motion.div
                      key="mode-scale"
                      initial={{opacity: 0}}
                      animate={{opacity: 1}}
                      exit={{opacity: 0}}
                      transition={{duration: 0.16, ease: MODAL_EASE}}
                      className="space-y-4"
                    >
                      <div className="relative flex aspect-[4/3] w-full flex-col justify-between overflow-hidden rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-5">
                        <div className="flex items-center justify-between text-xs text-[#52525B]">
                          <span>Simulador de Proporção Calibrado (Escala Milimétrica)</span>
                          <span className="font-mono font-medium text-[#18181B] tabular-nums">
                            {product.dimensionsMm.label}
                          </span>
                        </div>

                        <div className="my-auto flex items-center justify-center gap-10">
                          <div className="relative flex flex-col items-center">
                            <svg
                              width="190"
                              height="190"
                              viewBox="0 0 190 190"
                              aria-label="Proporção na mão"
                              className="overflow-visible"
                            >
                              <path
                                d="M52 180 L48 112 C48 102 58 98 62 108 L64 62 C64 52 76 52 76 62 L78 95 L82 42 C82 32 95 32 95 42 L96 92 L102 48 C102 38 114 38 114 48 L113 96 L122 65 C124 56 135 58 133 68 L126 118 C124 146 112 168 106 180 Z"
                                fill={skinTone.hex}
                                stroke="#18181B"
                                strokeOpacity="0.18"
                                strokeWidth="1.2"
                                className="transition-[fill] duration-200"
                              />
                              {product.category === 'bullion' ? (
                                <g transform={`translate(${95 - itemW / 2}, ${115 - itemH / 2})`}>
                                  <rect
                                    width={itemW}
                                    height={itemH}
                                    rx={4}
                                    fill="url(#goldScaleGrad)"
                                    stroke="#6F511A"
                                    strokeWidth="1.2"
                                  />
                                  <text
                                    x={itemW / 2}
                                    y={itemH / 2 + 3}
                                    textAnchor="middle"
                                    fontSize="9"
                                    fontFamily="IBM Plex Mono, monospace"
                                    fill="#432F0B"
                                  >
                                    {product.weightGrams}g
                                  </text>
                                </g>
                              ) : product.category === 'gemstone' ? (
                                <g transform="translate(88, 66)">
                                  <polygon
                                    points={`0,${-itemH / 3} ${itemW / 3},0 0,${itemH / 3} ${-itemW / 3},0`}
                                    fill={
                                      product.id.includes('emerald')
                                        ? '#15803D'
                                        : product.id.includes('paraiba')
                                        ? '#0284C7'
                                        : '#F8FAFC'
                                    }
                                    stroke="#18181B"
                                    strokeWidth="1"
                                  />
                                </g>
                              ) : (
                                <g transform="translate(88, 72)">
                                  <ellipse
                                    cx="0"
                                    cy="0"
                                    rx={Math.max(10, (ringSize - 10) * 0.4 + 9)}
                                    ry={4.5}
                                    fill="none"
                                    stroke="#B58D3D"
                                    strokeWidth="3.5"
                                  />
                                  {isRing && product.gemSpecs && (
                                    <rect
                                      x="-5"
                                      y="-6"
                                      width="10"
                                      height="8"
                                      rx="1"
                                      fill="#FFFFFF"
                                      stroke="#18181B"
                                      strokeWidth="0.9"
                                    />
                                  )}
                                </g>
                              )}
                              <defs>
                                <linearGradient id="goldScaleGrad" x1="0" y1="0" x2="1" y2="1">
                                  <stop offset="0%" stopColor="#F5E19E" />
                                  <stop offset="50%" stopColor="#D4AF37" />
                                  <stop offset="100%" stopColor="#9A742E" />
                                </linearGradient>
                              </defs>
                            </svg>
                            <span className="mt-1 text-[11px] text-[#71717A]">
                              Referência anatômica na mão
                            </span>
                          </div>

                          <div className="flex flex-col items-center">
                            <div
                              style={{width: `${coinPx}px`, height: `${coinPx}px`}}
                              className="flex items-center justify-center rounded-full border border-dashed border-[#9A742E] bg-[#FAF8F5] text-center"
                            >
                              <span className="font-mono text-[10px] leading-tight text-[#52525B] tabular-nums">
                                Moeda R$1
                                <br />
                                Ø 27 mm
                              </span>
                            </div>
                            <span className="mt-3 text-[11px] text-[#71717A]">
                              Comparativo padrão
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#F0ECE4] pt-3">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-[#52525B]">Tom de pele:</span>
                            {SKIN_TONES.map((tone) => (
                              <button
                                key={tone.id}
                                type="button"
                                onClick={() => setSkinTone(tone)}
                                aria-label={`Tom de pele ${tone.label}`}
                                style={{backgroundColor: tone.hex}}
                                className={`tactile-btn h-5 w-5 rounded-full border cursor-pointer ${
                                  skinTone.id === tone.id
                                    ? 'border-[#18181B] ring-2 ring-[#6B1D2F]'
                                    : 'border-[#D4CFC7]'
                                }`}
                              />
                            ))}
                          </div>

                          {isRing && (
                            <label className="flex items-center gap-2 text-xs text-[#52525B]">
                              <span>Aro:</span>
                              <select
                                value={ringSize}
                                onChange={(e) => setRingSize(Number(e.target.value))}
                                className="rounded border border-[#E7E1D8] bg-[#FAF8F5] px-2 py-1 font-mono text-xs text-[#18181B]"
                              >
                                {[12, 14, 15, 16, 17, 18, 20, 22, 24].map((sz) => (
                                  <option key={sz} value={sz}>
                                    {sz}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Pre-purchase Digital Certificate Drawer with smooth grid-row collapse */}
                <div className="mt-5 rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <FileCheck2 className="h-4 w-4 text-[#9A742E]" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-semibold text-[#18181B]">
                          Certificado Digital Prévio · {product.certificate.issuer} ({product.certificate.reportNumber})
                        </p>
                        <p className="text-[11px] text-[#52525B]">
                          {product.certificate.purityOrGrade} · Emitido em {product.certificate.issuedAt}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowCertificateDetail((v) => !v)}
                      className="tactile-btn rounded-lg border border-[#E7E1D8] px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F3EFE9] cursor-pointer"
                    >
                      {showCertificateDetail ? 'Ocultar laudo' : 'Inspecionar laudo'}
                    </button>
                  </div>

                  <div className="collapsible-grid" data-open={showCertificateDetail}>
                    <div className="collapsible-inner">
                      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#F0ECE4] pt-4 text-xs sm:grid-cols-2">
                        <div>
                          <span className="text-[#71717A]">Método de Ensaio:</span>
                          <p className="mt-0.5 font-medium text-[#18181B]">
                            {product.certificate.assayMethod}
                          </p>
                        </div>
                        <div>
                          <span className="text-[#71717A]">Inscrição a Laser / Punção:</span>
                          <p className="mt-0.5 font-mono font-medium text-[#18181B]">
                            {product.certificate.inscriptionId}
                          </p>
                        </div>
                        <div className="sm:col-span-2">
                          <span className="text-[#71717A]">Hash de Autenticidade do Laudo:</span>
                          <p className="mt-0.5 font-mono text-[11px] text-[#52525B]">
                            {product.certificate.hash}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Contiguous Purchase Module */}
              <div className="flex flex-col justify-between p-6 lg:col-span-5 lg:p-8">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#71717A]">
                    <span>{categoryLabel(product.category)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{product.sku}</span>
                    <span aria-hidden="true">·</span>
                    <span>{product.availability}</span>
                  </div>

                  <h2 className="mt-2 font-display text-3xl font-semibold text-[#18181B]">
                    {product.name}
                  </h2>
                  <p className="mt-1 text-sm text-[#52525B]">{product.subtitle}</p>

                  <div className="mt-6 border-y border-[#E7E1D8] py-4">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs font-medium text-[#52525B]">
                        {customerMode === 'B2B' ? 'Cotação Atacado B2B' : 'Valor à Vista'}
                      </span>
                      {product.dynamicGoldLinked && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#9A742E]">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Trava 10 min no checkout
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-3xl font-semibold text-[#18181B] tabular-nums">
                      <AnimatedNumber value={price} formatter={formatBrl} />
                    </p>
                    {product.dynamicGoldLinked && product.weightGrams && (
                      <p className="mt-1 font-mono text-xs text-[#71717A] tabular-nums">
                        Base spot 24k: {formatBrl(quote.goldBrlPerGram24k)}/g × {product.weightGrams}g (+{product.spreadPct}%)
                      </p>
                    )}
                  </div>

                  <p className="mt-5 text-sm leading-relaxed text-[#3F3F46]">{product.description}</p>

                  {product.gemSpecs && (
                    <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-4 text-xs">
                      <div>
                        <dt className="text-[#71717A]">Quilate (Carat)</dt>
                        <dd className="font-mono font-semibold text-[#18181B] tabular-nums">
                          {product.gemSpecs.carat.toFixed(2)} ct
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#71717A]">Cor (Color)</dt>
                        <dd className="font-semibold text-[#18181B]">{product.gemSpecs.color}</dd>
                      </div>
                      <div>
                        <dt className="text-[#71717A]">Pureza (Clarity)</dt>
                        <dd className="font-mono font-semibold text-[#18181B]">
                          {product.gemSpecs.clarity}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#71717A]">Lapidação (Cut)</dt>
                        <dd className="font-semibold text-[#18181B]">{product.gemSpecs.cut}</dd>
                      </div>
                      <div>
                        <dt className="text-[#71717A]">Origem</dt>
                        <dd className="font-semibold text-[#18181B]">{product.gemSpecs.origin}</dd>
                      </div>
                      <div>
                        <dt className="text-[#71717A]">Dimensões</dt>
                        <dd className="font-mono font-semibold text-[#18181B]">
                          {product.dimensionsMm.label}
                        </dd>
                      </div>
                    </dl>
                  )}

                  <ul className="mt-5 space-y-2">
                    {product.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-[#3F3F46]">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A742E]"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Purchase CTAs */}
                <div className="mt-8 space-y-3 border-t border-[#E7E1D8] pt-6">
                  <button
                    type="button"
                    onClick={() => onBuyNow(product, isRing ? ringSize : undefined)}
                    className="tactile-btn w-full rounded-lg bg-[#6B1D2F] px-5 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#541524] cursor-pointer"
                  >
                    {product.dynamicGoldLinked
                      ? 'Travar Cotação e Comprar'
                      : 'Comprar com Seguro Total'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(product, isRing ? ringSize : undefined);
                      onClose();
                    }}
                    className="tactile-btn w-full rounded-lg border border-[#E7E1D8] bg-[#FFFFFF] px-5 py-2.5 text-sm font-medium text-[#18181B] hover:bg-[#F3EFE9] cursor-pointer"
                  >
                    Adicionar à Sacola
                  </button>
                  <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#71717A]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#9A742E]" aria-hidden="true" />
                    <span>
                      {price > 10000
                        ? 'Valor acima de R$ 10.000: validação KYC/PLD integrada no checkout'
                        : 'Transporte blindado discreto e entrega autenticada por token SMS'}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
