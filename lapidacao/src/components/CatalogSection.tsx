import {useMemo, useState} from 'react';
import {motion} from 'motion/react';
import {Search, SlidersHorizontal, ShieldCheck, ArrowUpRight, Check} from 'lucide-react';
import type {
  CertificationLab,
  CustomerMode,
  Product,
  ProductCategory,
  QuoteSnapshot,
} from '../types/catalog';
import {categoryLabel, computeProductPriceBrl, formatBrl} from '../utils/format';
import {AnimatedNumber} from './AnimatedNumber';

interface CatalogSectionProps {
  products: Product[];
  quote: QuoteSnapshot;
  customerMode: CustomerMode;
  onChangeCustomerMode: (mode: CustomerMode) => void;
  selectedCategory: 'all' | ProductCategory;
  onSelectCategory: (cat: 'all' | ProductCategory) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

const TAB_SPRING = {type: 'spring' as const, stiffness: 460, damping: 38};

export function CatalogSection({
  products,
  quote,
  customerMode,
  onChangeCustomerMode,
  selectedCategory,
  onSelectCategory,
  onSelectProduct,
  onQuickAdd,
}: CatalogSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [show4CsFilters, setShow4CsFilters] = useState(false);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);

  // 4Cs & gemological filter states
  const [minCarat, setMinCarat] = useState<number>(0);
  const [clarityFilter, setClarityFilter] = useState<string>('all');
  const [cutFilter, setCutFilter] = useState<string>('all');
  const [certFilter, setCertFilter] = useState<'all' | CertificationLab>('all');
  const [originFilter, setOriginFilter] = useState<string>('all');

  const isGemFocus = selectedCategory === 'gemstone' || show4CsFilters;

  const filteredProducts = useMemo(() => {
    return products.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const haystack = `${item.name} ${item.subtitle} ${item.sku} ${item.certificate.issuer} ${item.gemSpecs?.origin ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (
        isGemFocus &&
        (minCarat > 0 ||
          clarityFilter !== 'all' ||
          cutFilter !== 'all' ||
          certFilter !== 'all' ||
          originFilter !== 'all')
      ) {
        if (!item.gemSpecs) {
          if (
            minCarat > 0 ||
            clarityFilter !== 'all' ||
            cutFilter !== 'all' ||
            originFilter !== 'all'
          ) {
            return false;
          }
          if (certFilter !== 'all' && item.certificate.issuer !== certFilter) {
            return false;
          }
          return true;
        }
        if (item.gemSpecs.carat < minCarat) return false;
        if (clarityFilter !== 'all' && item.gemSpecs.clarity !== clarityFilter) return false;
        if (cutFilter !== 'all' && item.gemSpecs.cut !== cutFilter) return false;
        if (certFilter !== 'all' && item.gemSpecs.certification !== certFilter) return false;
        if (originFilter !== 'all' && item.gemSpecs.origin !== originFilter) return false;
      }

      return true;
    });
  }, [
    products,
    selectedCategory,
    searchQuery,
    isGemFocus,
    minCarat,
    clarityFilter,
    cutFilter,
    certFilter,
    originFilter,
  ]);

  const reset4Cs = () => {
    setMinCarat(0);
    setClarityFilter('all');
    setCutFilter('all');
    setCertFilter('all');
    setOriginFilter('all');
  };

  const handleQuickAddClick = (product: Product) => {
    onQuickAdd(product);
    setRecentlyAddedId(product.id);
    setTimeout(() => {
      setRecentlyAddedId((curr) => (curr === product.id ? null : curr));
    }, 1200);
  };

  return (
    <section id="catalogo" className="mx-auto max-w-[1280px] px-6 py-16">
      {/* Section Header */}
      <div className="flex flex-col gap-6 border-b border-[#E7E1D8] pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wider uppercase text-[#71717A]">
            Acervo Certificado · Precificação em Tempo Real
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#18181B] sm:text-4xl">
            Metais Nobres, Alta Joalheria e Gemas 4Cs
          </h2>
        </div>

        {/* Account Mode (B2C / B2B) with shared layoutId indicator */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Perfil de compra"
            className="inline-flex items-center rounded-lg border border-[#E7E1D8] bg-[#F3EFE9] p-1"
          >
            {(
              [
                {id: 'B2C', label: 'Investidor B2C'},
                {id: 'B2B', label: 'Joalheiro B2B'},
              ] as const
            ).map((mode) => {
              const active = customerMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onChangeCustomerMode(mode.id)}
                  className={`tactile-btn relative rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? mode.id === 'B2B'
                        ? 'text-[#FAF8F5]'
                        : 'text-[#18181B]'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="customer-mode-pill"
                      transition={TAB_SPRING}
                      className={`absolute inset-0 rounded-md shadow-xs ${
                        mode.id === 'B2B' ? 'bg-[#6B1D2F]' : 'bg-[#FFFFFF]'
                      }`}
                    />
                  )}
                  <span className="relative z-10">{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Category Tabs, Search & 4Cs Toggle */}
      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F3EFE9] p-1">
          {(
            [
              {id: 'all', label: 'Todo o Acervo'},
              {id: 'bullion', label: 'Ouro de Investimento'},
              {id: 'jewelry', label: 'Joalheria 18k'},
              {id: 'gemstone', label: 'Gemas Avulsas (4Cs)'},
            ] as const
          ).map((tab) => {
            const active = selectedCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectCategory(tab.id)}
                className={`tactile-btn relative rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-[#18181B]' : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="catalog-category-pill"
                    transition={TAB_SPRING}
                    className="absolute inset-0 rounded-md bg-[#FFFFFF] shadow-xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por peça, pureza, GIA, origem..."
              aria-label="Buscar no catálogo"
              className="w-full rounded-lg border border-[#E7E1D8] bg-[#FFFFFF] py-2 pl-9 pr-4 text-sm text-[#18181B] placeholder:text-[#71717A] transition-colors focus:border-[#6B1D2F] sm:w-72"
            />
          </div>

          <button
            type="button"
            onClick={() => setShow4CsFilters((prev) => !prev)}
            className={`tactile-btn inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              isGemFocus
                ? 'border-[#6B1D2F] bg-[#6B1D2F]/10 text-[#6B1D2F]'
                : 'border-[#E7E1D8] bg-[#FFFFFF] text-[#18181B] hover:bg-[#F3EFE9]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filtros 4Cs</span>
          </button>
        </div>
      </div>

      {/* Smooth Grid-Row Collapsible 4Cs Filter Drawer */}
      <div className="collapsible-grid" data-open={isGemFocus}>
        <div className="collapsible-inner">
          <div className="mt-6 rounded-xl border border-[#E7E1D8] bg-[#F3EFE9]/70 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E7E1D8] pb-4">
              <div>
                <h3 className="text-sm font-semibold text-[#18181B]">
                  Filtros Gemológicos Avançados (4Cs, Origem e Laudo)
                </h3>
                <p className="mt-0.5 text-xs text-[#52525B]">
                  Refine pedras certificadas por quilate mínimo, pureza óptica, lapidação e laboratório emissor.
                </p>
              </div>
              <button
                type="button"
                onClick={reset4Cs}
                className="tactile-btn text-xs font-medium text-[#6B1D2F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Limpar filtros
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <label className="block">
                <span className="block text-xs font-medium text-[#52525B]">
                  Quilate mínimo ({minCarat.toFixed(2)} ct)
                </span>
                <input
                  type="range"
                  min={0}
                  max={2.4}
                  step={0.15}
                  value={minCarat}
                  onChange={(e) => setMinCarat(Number(e.target.value))}
                  className="mt-2.5 w-full accent-[#6B1D2F] cursor-pointer"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#52525B]">Pureza (Clarity)</span>
                <select
                  value={clarityFilter}
                  onChange={(e) => setClarityFilter(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#E7E1D8] bg-[#FFFFFF] px-3 py-2 text-xs text-[#18181B]"
                >
                  <option value="all">Todas as purezas</option>
                  <option value="IF">IF (Internally Flawless)</option>
                  <option value="VVS1">VVS1 (Inclusões Mínimas)</option>
                  <option value="VVS2">VVS2</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#52525B]">Lapidação (Cut)</span>
                <select
                  value={cutFilter}
                  onChange={(e) => setCutFilter(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#E7E1D8] bg-[#FFFFFF] px-3 py-2 text-xs text-[#18181B]"
                >
                  <option value="all">Todas as lapidações</option>
                  <option value="Ideal">Ideal (Triple EX)</option>
                  <option value="Excelente">Excelente</option>
                  <option value="Esmeralda">Esmeralda (Step-Cut)</option>
                  <option value="Oval">Oval</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#52525B]">Certificação</span>
                <select
                  value={certFilter}
                  onChange={(e) => setCertFilter(e.target.value as 'all' | CertificationLab)}
                  className="mt-1.5 w-full rounded-lg border border-[#E7E1D8] bg-[#FFFFFF] px-3 py-2 text-xs text-[#18181B]"
                >
                  <option value="all">GIA, IGI ou IBGM</option>
                  <option value="GIA">GIA (Gemological Institute)</option>
                  <option value="IGI">IGI</option>
                  <option value="IBGM">IBGM</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-[#52525B]">Origem</span>
                <select
                  value={originFilter}
                  onChange={(e) => setOriginFilter(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#E7E1D8] bg-[#FFFFFF] px-3 py-2 text-xs text-[#18181B]"
                >
                  <option value="all">Todas as origens</option>
                  <option value="Brasil">Brasil</option>
                  <option value="Colômbia">Colômbia (Muzo)</option>
                  <option value="África do Sul">África do Sul</option>
                  <option value="Suíça">Suíça</option>
                </select>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="mt-12 rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] px-6 py-14 text-center">
          <p className="font-display text-2xl font-medium text-[#18181B]">
            Nenhuma peça encontrada com estes critérios gemológicos
          </p>
          <p className="mt-2 text-sm text-[#52525B]">
            Ajuste os filtros 4Cs ou limpe a busca para visualizar todo o acervo certificado.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              onSelectCategory('all');
              reset4Cs();
            }}
            className="tactile-btn mt-6 rounded-lg bg-[#6B1D2F] px-5 py-2.5 text-xs font-medium text-[#FAF8F5] hover:bg-[#541524] cursor-pointer"
          >
            Exibir todo o catálogo
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => {
            const unitPrice = computeProductPriceBrl(product, quote, customerMode);
            const retailPrice = computeProductPriceBrl(product, quote, 'B2C');
            const isAdded = recentlyAddedId === product.id;

            return (
              <article
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] transition-[transform,box-shadow,border-color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:-translate-y-0.5 hover:border-[#D4C7B5] hover:shadow-md"
              >
                {/* Media Frame 4:3 */}
                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-[#F3EFE9] text-left cursor-pointer"
                >
                  <img
                    src={product.image}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className={`h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.03] ${
                      product.imageCropClass ?? ''
                    }`}
                  />
                </button>

                {/* Clean Metadata & Price */}
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#71717A]">
                      <span>{categoryLabel(product.category)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Laudo {product.certificate.issuer}</span>
                      <span aria-hidden="true">·</span>
                      <span>{product.availability}</span>
                    </div>

                    <h3 className="mt-2 text-lg font-semibold leading-snug text-[#18181B]">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="text-left transition-colors hover:text-[#6B1D2F] cursor-pointer"
                      >
                        {product.name}
                      </button>
                    </h3>

                    <p className="mt-1 text-xs text-[#52525B]">{product.subtitle}</p>
                  </div>

                  <div className="mt-6 border-t border-[#F0ECE4] pt-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <p className="font-mono text-base font-semibold text-[#18181B] tabular-nums">
                          <AnimatedNumber value={unitPrice} formatter={formatBrl} />
                        </p>
                        {customerMode === 'B2B' ? (
                          <p className="mt-0.5 text-[11px] text-[#71717A] tabular-nums">
                            Varejo B2C: <span className="line-through">{formatBrl(retailPrice)}</span> ({product.b2bDiscountPct}% B2B)
                          </p>
                        ) : product.dynamicGoldLinked ? (
                          <p className="mt-0.5 text-[11px] text-[#71717A]">
                            Atrelado à onça troy · Atualiza a cada 60s
                          </p>
                        ) : (
                          <p className="mt-0.5 text-[11px] text-[#71717A]">
                            Seguro total de entrega incluído
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product)}
                          aria-label={`Inspecionar ${product.name}`}
                          className="tactile-btn inline-flex items-center gap-1 rounded-lg border border-[#E7E1D8] px-3 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F3EFE9] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Detalhes</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickAddClick(product)}
                          className={`tactile-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium text-[#FAF8F5] whitespace-nowrap shrink-0 cursor-pointer ${
                            isAdded
                              ? 'bg-[#15803D]'
                              : 'bg-[#18181B] hover:bg-[#6B1D2F]'
                          }`}
                        >
                          {isAdded && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                          <span>{isAdded ? 'Adicionado' : 'Adicionar'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#52525B]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#9A742E]" aria-hidden="true" />
                      <span>Certificado {product.certificate.reportNumber}</span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
