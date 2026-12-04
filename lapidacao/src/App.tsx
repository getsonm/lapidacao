import {useCallback, useEffect, useState} from 'react';
import {AnimatePresence, MotionConfig, motion} from 'motion/react';
import {RefreshCw, ShieldCheck, ArrowDownRight, Lock, FileCheck2} from 'lucide-react';
import {CATALOG_PRODUCTS} from './data/catalog';
import type {
  AuditEntry,
  CartItem,
  CustomerMode,
  OrderRecord,
  PassportAsset,
  PriceLock,
  Product,
  ProductCategory,
  QuoteSnapshot,
} from './types/catalog';
import {formatBrl, formatUsd} from './utils/format';
import {Header, type ActiveSection} from './components/Header';
import {CatalogSection} from './components/CatalogSection';
import {ProductDetailModal} from './components/ProductDetailModal';
import {CartCheckoutDrawer} from './components/CartCheckoutDrawer';
import {BuybackSection} from './components/BuybackSection';
import {PassportVaultSection} from './components/PassportVaultSection';
import {AnimatedNumber} from './components/AnimatedNumber';
import {ToastStack, type ToastItem} from './components/ToastStack';
import {HeroBullionShowcase} from './components/HeroBullionShowcase';

const INITIAL_QUOTE: QuoteSnapshot = {
  xauUsdPerOz: 2684.4,
  usdBrl: 5.79,
  goldBrlPerGram24k: 499.71,
  goldBrlPerGram18k: 374.78,
  changePct24h: 0.84,
  updatedAt: new Date().toISOString(),
  nextRefreshAt: new Date(Date.now() + 60_000).toISOString(),
  source: 'LBMA Spot / BCB PTAX Referência',
};

const EASE_OUT_QUINT = [0.23, 1, 0.32, 1] as const;

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('catalog');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ProductCategory>('all');
  const [customerMode, setCustomerMode] = useState<CustomerMode>('B2C');

  const [quote, setQuote] = useState<QuoteSnapshot>(INITIAL_QUOTE);
  const [quoteCountdown, setQuoteCountdown] = useState<number>(60);
  const [refreshingQuote, setRefreshingQuote] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [priceLock, setPriceLock] = useState<PriceLock | null>(null);

  const [assets, setAssets] = useState<PassportAsset[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `tst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), {...toast, id}]);
      setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast]
  );

  const fetchQuote = useCallback(
    async (manual = false) => {
      setRefreshingQuote(true);
      try {
        const res = await fetch(`/api/quotes${manual ? '?refresh=1' : ''}`);
        if (res.ok) {
          const data: QuoteSnapshot = await res.json();
          setQuote(data);
          setQuoteCountdown(60);
          if (manual) {
            pushToast({
              title: 'Cotação atualizada',
              description: `Ouro 24k: ${formatBrl(data.goldBrlPerGram24k)}/g · Onça ${formatUsd(data.xauUsdPerOz)}`,
              variant: 'default',
            });
          }
        }
      } catch {
        // Keep last valid quote on transient failure
      } finally {
        setRefreshingQuote(false);
      }
    },
    [pushToast]
  );

  const fetchPassportState = useCallback(async () => {
    try {
      const res = await fetch('/api/passport');
      if (res.ok) {
        const data = await res.json();
        setAssets(data.assets ?? []);
        setOrders(data.orders ?? []);
        setAuditLogs(data.auditLogs ?? []);
      }
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    fetchQuote(false);
    fetchPassportState();
    const interval = setInterval(() => {
      fetchQuote(false);
    }, 60_000);
    return () => clearInterval(interval);
  }, [fetchQuote, fetchPassportState]);

  useEffect(() => {
    const ticker = setInterval(() => {
      setQuoteCountdown((prev) => (prev <= 1 ? 60 : prev - 1));
    }, 1000);
    return () => clearInterval(ticker);
  }, []);

  const handleRequestPriceLock = async () => {
    try {
      const res = await fetch('/api/price-lock', {method: 'POST'});
      if (res.ok) {
        const lock: PriceLock = await res.json();
        setPriceLock(lock);
        pushToast({
          title: 'Cotação travada por 10 minutos',
          description: `Protocolo ${lock.lockId} · Ouro 24k garantido a ${formatBrl(lock.quote.goldBrlPerGram24k)}/g`,
          variant: 'lock',
        });
        fetchPassportState();
      }
    } catch {
      // ignore
    }
  };

  const handleNavigate = (
    section: ActiveSection,
    categoryFilter?: 'all' | ProductCategory
  ) => {
    setActiveSection(section);
    if (categoryFilter) {
      setSelectedCategory(categoryFilter);
      setTimeout(() => {
        const el = document.getElementById('catalogo');
        if (el) el.scrollIntoView({behavior: 'smooth'});
      }, 80);
    } else {
      window.scrollTo({top: 0, behavior: 'smooth'});
    }
  };

  const addToCart = (product: Product, selectedRingSize?: number, showToast = true) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? {...i, quantity: i.quantity + 1} : i
        );
      }
      return [...prev, {product, quantity: 1, selectedRingSize}];
    });
    if (showToast) {
      pushToast({
        title: 'Item adicionado à sacola',
        description: product.name,
        variant: 'success',
        actionLabel: 'Abrir sacola',
        onAction: () => setCartOpen(true),
      });
    }
  };

  const handleBuyNow = async (product: Product, selectedRingSize?: number) => {
    addToCart(product, selectedRingSize, false);
    setSelectedProduct(null);
    if (product.dynamicGoldLinked) {
      await handleRequestPriceLock();
    }
    setCartOpen(true);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? {...item, quantity: Math.max(0, item.quantity + delta)}
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <MotionConfig reducedMotion="user">
      <div id="topo" className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#18181B]">
        <Header
          activeSection={activeSection}
          selectedCategory={selectedCategory}
          onNavigate={handleNavigate}
          cartCount={cartCount}
          onOpenCart={() => setCartOpen(true)}
        />

        <main className="flex-1">
          <AnimatePresence mode="wait">
            {activeSection === 'catalog' && (
              <motion.div
                key="section-catalog"
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                transition={{duration: 0.18, ease: EASE_OUT_QUINT}}
              >
                {/* Hero Split Section */}
                <section className="mx-auto max-w-[1280px] px-6 pt-10 pb-8">
                  <div className="grid grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-[#E7E1D8] bg-[#FFFFFF] lg:grid-cols-12">
                    <div className="flex flex-col justify-between p-8 sm:p-12 lg:col-span-6">
                      <div>
                        <p className="text-xs font-medium tracking-wider uppercase text-[#6B1D2F]">
                          Ouro 24k LBMA · Alta Joalheria 18k · Gemas GIA
                        </p>
                        <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-[#18181B] sm:text-5xl">
                          Patrimônio físico em ouro, joias e gemas certificadas.
                        </h1>
                        <p className="mt-5 max-w-xl text-base leading-relaxed text-[#52525B]">
                          Precificação atrelada à onça troy com trava de 10 minutos no checkout, laudos gemológicos prévios, validação PLD integrada e logística blindada com seguro integral.
                        </p>
                      </div>

                      <div className="mt-8 flex flex-wrap items-center gap-4">
                        <button
                          type="button"
                          onClick={() => handleNavigate('catalog', 'bullion')}
                          className="tactile-btn inline-flex items-center gap-2 rounded-lg bg-[#6B1D2F] px-6 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#541524] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Explorar Ouro e Acervo</span>
                          <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleNavigate('buyback')}
                          className="tactile-btn rounded-lg border border-[#E7E1D8] bg-[#FAF8F5] px-5 py-3 text-sm font-medium text-[#18181B] hover:bg-[#F3EFE9] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Programa de Recompra
                        </button>
                      </div>
                    </div>

                    <div className="relative flex lg:col-span-6">
                      <HeroBullionShowcase
                        products={CATALOG_PRODUCTS}
                        quote={quote}
                        customerMode={customerMode}
                        onInspectProduct={setSelectedProduct}
                      />
                    </div>
                  </div>

                  {/* Full-Width 4-Column Live Quote & Assurance Strip with rolling numbers */}
                  <div className="mt-6 grid grid-cols-1 divide-y divide-[#E7E1D8] rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
                    <div className="px-6 py-4">
                      <p className="text-xs text-[#71717A]">Ouro Fino 24k (999.9 / g)</p>
                      <p className="mt-1 font-mono text-xl font-semibold text-[#18181B] tabular-nums">
                        <AnimatedNumber value={quote.goldBrlPerGram24k} formatter={formatBrl} />
                      </p>
                    </div>
                    <div className="px-6 py-4">
                      <p className="text-xs text-[#71717A]">Ouro 18k Referência (750 / g)</p>
                      <p className="mt-1 font-mono text-xl font-semibold text-[#18181B] tabular-nums">
                        <AnimatedNumber value={quote.goldBrlPerGram18k} formatter={formatBrl} />
                      </p>
                    </div>
                    <div className="px-6 py-4">
                      <p className="text-xs text-[#71717A]">Onça Troy Spot · PTAX</p>
                      <p className="mt-1 font-mono text-xl font-semibold text-[#18181B] tabular-nums">
                        <AnimatedNumber value={quote.xauUsdPerOz} formatter={formatUsd} />{' '}
                        <span className="text-xs font-normal text-[#52525B]">
                          · R$ {quote.usdBrl.toFixed(2)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 px-6 py-4">
                      <div>
                        <p className="text-xs text-[#71717A]">Atualização Automática</p>
                        <p className="mt-1 font-mono text-sm font-medium text-[#18181B] tabular-nums">
                          Próxima em {quoteCountdown}s
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => fetchQuote(true)}
                        disabled={refreshingQuote}
                        aria-label="Atualizar cotação agora"
                        className="tactile-btn inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E7E1D8] px-3 text-xs font-medium text-[#18181B] hover:bg-[#F3EFE9] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${refreshingQuote ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>Atualizar</span>
                      </button>
                    </div>
                  </div>
                </section>

                {/* Primary Product Catalog */}
                <CatalogSection
                  products={CATALOG_PRODUCTS}
                  quote={quote}
                  customerMode={customerMode}
                  onChangeCustomerMode={(mode) => {
                    setCustomerMode(mode);
                    pushToast({
                      title:
                        mode === 'B2B'
                          ? 'Tabela Atacado B2B ativada'
                          : 'Tabela Varejo B2C ativada',
                      description:
                        mode === 'B2B'
                          ? 'Preços atualizados com descontos institucionais para joalheiros.'
                          : 'Preços padrão para investidores e consumidores finais.',
                    });
                  }}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                  onSelectProduct={setSelectedProduct}
                  onQuickAdd={(product) => addToCart(product)}
                />

                {/* Craftsmanship, Compliance & Armored Logistics Pillars */}
                <section className="border-t border-[#E7E1D8] bg-[#F3EFE9]/60">
                  <div className="mx-auto max-w-[1280px] px-6 py-16">
                    <div className="max-w-2xl">
                      <p className="text-xs font-medium tracking-wider uppercase text-[#6B1D2F]">
                        Segurança Institucional · Conformidade PLD/COAF
                      </p>
                      <h2 className="mt-2 font-display text-3xl font-semibold text-[#18181B]">
                        Rigor financeiro em cada grama e quilate
                      </h2>
                    </div>

                    <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
                      <div className="rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-6">
                        <FileCheck2 className="h-5 w-5 text-[#9A742E]" aria-hidden="true" />
                        <h3 className="mt-4 text-base font-semibold text-[#18181B]">
                          Passaporte Digital &amp; Laudos
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
                          Inspecione relatórios GIA, IGI, IBGM e ensaios 999.9 antes da compra. Após a liquidação, emitimos Passaporte Digital com número de série vinculado ao seu CPF ou CNPJ.
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-6">
                        <Lock className="h-5 w-5 text-[#9A742E]" aria-hidden="true" />
                        <h3 className="mt-4 text-base font-semibold text-[#18181B]">
                          Trava de Preço &amp; KYC Ágil
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
                          O cronômetro de 10 minutos protege sua cotação contra volatilidade cambial. Acima de R$ 10.000,00, a validação documental e biométrica ocorre diretamente no checkout.
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-6">
                        <ShieldCheck className="h-5 w-5 text-[#9A742E]" aria-hidden="true" />
                        <h3 className="mt-4 text-base font-semibold text-[#18181B]">
                          Entrega Blindada ou Cofre
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
                          Seguro cobrindo 100% da Nota Fiscal em embalagem neutra com conferência de documento e token SMS, ou custódia imediata em cofre terceirizado auditado.
                        </p>
                      </div>
                    </div>
                  </div>
                </section>
              </motion.div>
            )}

            {activeSection === 'buyback' && (
              <motion.div
                key="section-buyback"
                initial={{opacity: 0, y: 6}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -4}}
                transition={{duration: 0.2, ease: EASE_OUT_QUINT}}
              >
                <BuybackSection
                  assets={assets}
                  quote={quote}
                  onBuybackCompleted={fetchPassportState}
                  onNotify={(title, description) => pushToast({title, description, variant: 'success'})}
                />
              </motion.div>
            )}

            {activeSection === 'passport' && (
              <motion.div
                key="section-passport"
                initial={{opacity: 0, y: 6}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -4}}
                transition={{duration: 0.2, ease: EASE_OUT_QUINT}}
              >
                <PassportVaultSection
                  assets={assets}
                  orders={orders}
                  auditLogs={auditLogs}
                  onDeliveryConfirmed={fetchPassportState}
                  onNotify={(title, description) => pushToast({title, description, variant: 'success'})}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Quiet Editorial Footer */}
        <footer className="border-t border-[#E7E1D8] bg-[#FAF8F5]">
          <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-6 py-8 text-xs text-[#52525B] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="font-display text-base font-semibold text-[#18181B]">Lapidação de Diamantes e Comércio Tanfra</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Metais Nobres, Alta Joalheria e Gemas Certificadas</span>
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={() => handleNavigate('catalog', 'bullion')}
                className="tactile-btn hover:text-[#18181B] cursor-pointer"
              >
                Ouro Físico
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('buyback')}
                className="tactile-btn hover:text-[#18181B] cursor-pointer"
              >
                Recompra Garantida
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('passport')}
                className="tactile-btn hover:text-[#18181B] cursor-pointer"
              >
                Passaporte e Auditoria
              </button>
              <span>© 2026 Lapidação de Diamantes e Comércio Tanfra</span>
            </div>
          </div>
        </footer>

        <ProductDetailModal
          product={selectedProduct}
          quote={quote}
          customerMode={customerMode}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={(p, sz) => addToCart(p, sz)}
          onBuyNow={handleBuyNow}
        />

        <CartCheckoutDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          items={cart}
          quote={quote}
          customerMode={customerMode}
          priceLock={priceLock}
          onRequestPriceLock={handleRequestPriceLock}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onOrderCreated={() => {
            setCart([]);
            fetchPassportState();
          }}
          onGoToPassport={() => handleNavigate('passport')}
          onNotify={(title, description) => pushToast({title, description, variant: 'success'})}
        />

        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </div>
    </MotionConfig>
  );
}
