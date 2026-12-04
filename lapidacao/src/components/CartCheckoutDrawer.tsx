import {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  X,
  Lock,
  ShieldCheck,
  Trash2,
  Plus,
  Minus,
  CheckCircle2,
  Camera,
  FileText,
  Truck,
  Building2,
  RefreshCw,
  Copy,
  Check,
} from 'lucide-react';
import type {
  CartItem,
  CustomerMode,
  OrderRecord,
  PriceLock,
  QuoteSnapshot,
} from '../types/catalog';
import {computeProductPriceBrl, formatBrl, formatCountdown} from '../utils/format';
import {AnimatedNumber} from './AnimatedNumber';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  quote: QuoteSnapshot;
  customerMode: CustomerMode;
  priceLock: PriceLock | null;
  onRequestPriceLock: () => Promise<void>;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onOrderCreated: (order: OrderRecord) => void;
  onGoToPassport: () => void;
  onNotify?: (title: string, description?: string) => void;
}

const EASE_OUT_QUINT = [0.23, 1, 0.32, 1] as const;

export function CartCheckoutDrawer({
  open,
  onClose,
  items,
  quote,
  customerMode,
  priceLock,
  onRequestPriceLock,
  onUpdateQty,
  onRemoveItem,
  onOrderCreated,
  onGoToPassport,
  onNotify,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const [customerName, setCustomerName] = useState('');
  const [customerDoc, setCustomerDoc] = useState('');
  const [docFrontCaptured, setDocFrontCaptured] = useState(false);
  const [selfieCaptured, setSelfieCaptured] = useState(false);
  const [kycVerified, setKycVerified] = useState(false);
  const [kycReference, setKycReference] = useState<string | undefined>();
  const [kycLoading, setKycLoading] = useState(false);
  const [kycError, setKycError] = useState<string | null>(null);

  const [deliveryMode, setDeliveryMode] = useState<'entrega_segurada' | 'cofre_custodia'>(
    'entrega_segurada'
  );
  const [paymentMethod, setPaymentMethod] = useState<
    'PIX' | 'TED' | 'CARTAO' | 'FATURAMENTO_B2B'
  >('PIX');
  const [pixCopied, setPixCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const effectiveQuote = priceLock ? priceLock.quote : quote;

  const subtotal = items.reduce((acc, item) => {
    return acc + computeProductPriceBrl(item.product, effectiveQuote, customerMode) * item.quantity;
  }, 0);

  const requiresKyc = subtotal > 10000;
  const hasBullion = items.some((i) => i.product.category === 'bullion');

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!priceLock) {
      setSecondsLeft(0);
      return;
    }
    const update = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(priceLock.expiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [priceLock]);

  useEffect(() => {
    if (customerMode === 'B2B' && paymentMethod === 'PIX') {
      setPaymentMethod('FATURAMENTO_B2B');
    } else if (customerMode === 'B2C' && paymentMethod === 'FATURAMENTO_B2B') {
      setPaymentMethod('PIX');
    }
  }, [customerMode, paymentMethod]);

  const handleStartCheckout = async () => {
    setSubmitError(null);
    if (!priceLock || secondsLeft === 0) {
      await onRequestPriceLock();
    }
    setStep('checkout');
  };

  const handleVerifyKyc = async () => {
    setKycError(null);
    setKycLoading(true);
    try {
      const res = await fetch('/api/kyc/verify', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          fullName: customerName,
          documentNumber: customerDoc,
          documentType: customerMode === 'B2B' ? 'Contrato Social / CNH' : 'CNH / RG',
          docFrontCaptured,
          selfieCaptured,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setKycError(data.error || 'Falha na verificação KYC/PLD.');
      } else {
        setKycVerified(true);
        setKycReference(data.kycReference);
        onNotify?.('Identidade validada', `Protocolo PLD ${data.kycReference} aprovado.`);
      }
    } catch {
      setKycError('Não foi possível conectar ao serviço de conformidade PLD.');
    } finally {
      setKycLoading(false);
    }
  };

  const handleCompleteOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (requiresKyc && !kycVerified) {
      setSubmitError('Conclua a verificação de identidade KYC/PLD para valores acima de R$ 10.000,00.');
      return;
    }

    setSubmitting(true);
    try {
      const payloadItems = items.map((i) => ({
        productId: i.product.id,
        name: i.product.name,
        category: i.product.category,
        quantity: i.quantity,
        unitPriceBrl: computeProductPriceBrl(i.product, effectiveQuote, customerMode),
        weightGrams: i.product.weightGrams,
        purity: i.product.purity,
      }));

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          customerName,
          customerDocument: customerDoc,
          customerType: customerMode,
          paymentMethod,
          deliveryMode,
          items: payloadItems,
          priceLockId: priceLock?.lockId,
          kycVerified: requiresKyc ? kycVerified : true,
          kycReference,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'Não foi possível concluir o pedido.');
      } else {
        setConfirmedOrder(data);
        setStep('confirmed');
        onOrderCreated(data);
        onNotify?.(
          `Pedido ${data.orderId} liquidado`,
          `${data.nfeNumber} e Passaporte Digital emitidos.`
        );
      }
    } catch {
      setSubmitError('Erro de comunicação ao emitir Nota Fiscal e Passaporte.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyPix = () => {
    navigator.clipboard?.writeText('44.819.203/0001-90').catch(() => {});
    setPixCopied(true);
    setTimeout(() => setPixCopied(false), 1800);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="checkout-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Sacola e Checkout Seguro"
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.2, ease: EASE_OUT_QUINT}}
          className="fixed inset-0 z-50 flex justify-end bg-[#121214]/65 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            key="checkout-drawer-panel"
            initial={{x: '100%'}}
            animate={{x: 0}}
            exit={{x: '100%'}}
            transition={{duration: 0.28, ease: EASE_OUT_QUINT}}
            className="flex h-full w-full max-w-xl flex-col bg-[#FAF8F5] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-[#E7E1D8] px-6 py-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#18181B]">
                  {step === 'cart'
                    ? 'Sua Sacola'
                    : step === 'checkout'
                    ? 'Checkout Seguro & Compliance'
                    : 'Pedido Liquidado'}
                </h2>
                <p className="text-xs text-[#52525B]">
                  {customerMode === 'B2B' ? 'Mesa Corporativa B2B' : 'Aquisição Patrimonial B2C'} · Seguro 100% NF-e
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar sacola"
                className="tactile-btn inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E7E1D8] bg-[#FFFFFF] text-[#18181B] hover:bg-[#F3EFE9] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* 10-Min Price Lock Bar */}
            {items.length > 0 && step !== 'confirmed' && (
              <div className="flex items-center justify-between gap-4 border-b border-[#E7E1D8] bg-[#F3EFE9] px-6 py-3 text-xs">
                <div className="flex items-center gap-2 text-[#18181B]">
                  <Lock className="h-3.5 w-3.5 text-[#9A742E]" aria-hidden="true" />
                  {priceLock && secondsLeft > 0 ? (
                    <span>
                      Cotação travada ({priceLock.lockId}) · Restam{' '}
                      <strong className="font-mono tabular-nums">{formatCountdown(secondsLeft)}</strong>
                    </span>
                  ) : (
                    <span>
                      {hasBullion
                        ? 'A cotação do ouro será travada por 10 minutos ao iniciar o checkout.'
                        : 'Preços garantidos durante a sessão de checkout.'}
                    </span>
                  )}
                </div>

                {priceLock && secondsLeft === 0 && (
                  <button
                    type="button"
                    onClick={onRequestPriceLock}
                    className="tactile-btn inline-flex items-center gap-1 font-medium text-[#6B1D2F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>Renovar trava</span>
                  </button>
                )}
              </div>
            )}

            {/* Drawer Body with clean step crossfade */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              <AnimatePresence mode="wait">
                {step === 'cart' && (
                  <motion.div
                    key="step-cart"
                    initial={{opacity: 0, y: 6}}
                    animate={{opacity: 1, y: 0}}
                    exit={{opacity: 0, y: -6}}
                    transition={{duration: 0.18, ease: EASE_OUT_QUINT}}
                  >
                    {items.length === 0 ? (
                      <div className="py-16 text-center">
                        <p className="font-display text-2xl font-medium text-[#18181B]">
                          Sua sacola está vazia
                        </p>
                        <p className="mt-2 text-sm text-[#52525B]">
                          Explore barras 24k, joalheria 18k ou gemas certificadas GIA/IGI/IBGM.
                        </p>
                      </div>
                    ) : (
                      <ul className="divide-y divide-[#E7E1D8]">
                        {items.map((item) => {
                          const unitPrice = computeProductPriceBrl(
                            item.product,
                            effectiveQuote,
                            customerMode
                          );
                          return (
                            <li key={item.product.id} className="flex gap-4 py-5">
                              <img
                                src={item.product.image}
                                alt={item.product.name}
                                referrerPolicy="no-referrer"
                                className="h-20 w-24 shrink-0 rounded-lg border border-[#E7E1D8] object-cover"
                              />
                              <div className="flex flex-1 flex-col justify-between">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <h3 className="text-sm font-semibold text-[#18181B]">
                                      {item.product.name}
                                    </h3>
                                    <p className="text-xs text-[#52525B]">
                                      {item.product.certificate.issuer} · {item.product.sku}
                                      {item.selectedRingSize ? ` · Aro ${item.selectedRingSize}` : ''}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => onRemoveItem(item.product.id)}
                                    aria-label={`Remover ${item.product.name}`}
                                    className="tactile-btn p-1 text-[#71717A] hover:text-[#6B1D2F] cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                </div>

                                <div className="mt-3 flex items-center justify-between">
                                  <div className="inline-flex items-center rounded-lg border border-[#E7E1D8] bg-[#FFFFFF]">
                                    <button
                                      type="button"
                                      onClick={() => onUpdateQty(item.product.id, -1)}
                                      aria-label="Diminuir quantidade"
                                      className="tactile-btn px-2.5 py-1 text-[#52525B] hover:text-[#18181B] cursor-pointer"
                                    >
                                      <Minus className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                    <span className="px-2 font-mono text-xs font-medium text-[#18181B] tabular-nums">
                                      {item.quantity}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onUpdateQty(item.product.id, 1)}
                                      aria-label="Aumentar quantidade"
                                      className="tactile-btn px-2.5 py-1 text-[#52525B] hover:text-[#18181B] cursor-pointer"
                                    >
                                      <Plus className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                  </div>

                                  <p className="font-mono text-sm font-semibold text-[#18181B] tabular-nums">
                                    <AnimatedNumber
                                      value={unitPrice * item.quantity}
                                      formatter={formatBrl}
                                    />
                                  </p>
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </motion.div>
                )}

                {step === 'checkout' && (
                  <motion.form
                    key="step-checkout"
                    id="checkout-form"
                    onSubmit={handleCompleteOrder}
                    initial={{opacity: 0, y: 6}}
                    animate={{opacity: 1, y: 0}}
                    exit={{opacity: 0, y: -6}}
                    transition={{duration: 0.18, ease: EASE_OUT_QUINT}}
                    className="space-y-6"
                  >
                    <div className="rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-5">
                      <h3 className="text-sm font-semibold text-[#18181B]">
                        01. Titularidade Fiscal (NF-e e Passaporte Digital)
                      </h3>
                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label className="block">
                          <span className="block text-xs font-medium text-[#52525B]">
                            {customerMode === 'B2B' ? 'Razão Social / Responsável' : 'Nome Completo'}
                          </span>
                          <input
                            type="text"
                            required
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            placeholder="Ex: Marina Alencar"
                            className="mt-1.5 w-full rounded-lg border border-[#E7E1D8] px-3 py-2 text-sm text-[#18181B] focus:border-[#6B1D2F]"
                          />
                        </label>
                        <label className="block">
                          <span className="block text-xs font-medium text-[#52525B]">
                            {customerMode === 'B2B' ? 'CNPJ (14 dígitos)' : 'CPF (11 dígitos)'}
                          </span>
                          <input
                            type="text"
                            required
                            value={customerDoc}
                            onChange={(e) => setCustomerDoc(e.target.value)}
                            placeholder={
                              customerMode === 'B2B' ? '12.345.678/0001-90' : '384.210.948-12'
                            }
                            className="mt-1.5 w-full rounded-lg border border-[#E7E1D8] px-3 py-2 font-mono text-sm text-[#18181B] focus:border-[#6B1D2F]"
                          />
                        </label>
                      </div>
                    </div>

                    {requiresKyc ? (
                      <div className="rounded-xl border border-[#D4C3A3] bg-[#FFFFFF] p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-semibold text-[#18181B]">
                              02. Verificação de Identidade (KYC / PLD)
                            </h3>
                            <p className="mt-1 text-xs text-[#52525B]">
                              Obrigatória pela norma COAF/BACEN para operações acima de R$ 10.000,00. Validação em segundos.
                            </p>
                          </div>
                          {kycVerified && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              <span>Aprovado</span>
                            </span>
                          )}
                        </div>

                        {!kycVerified ? (
                          <div className="mt-4 space-y-4">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <button
                                type="button"
                                onClick={() => setDocFrontCaptured(true)}
                                className={`tactile-btn flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-xs font-medium cursor-pointer ${
                                  docFrontCaptured
                                    ? 'border-[#15803D] bg-[#15803D]/10 text-[#15803D]'
                                    : 'border-[#E7E1D8] bg-[#FAF8F5] text-[#18181B] hover:bg-[#F3EFE9]'
                                }`}
                              >
                                <FileText className="h-4 w-4" aria-hidden="true" />
                                <span>
                                  {docFrontCaptured ? 'RG / CNH Capturado' : 'Enviar RG ou CNH'}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setSelfieCaptured(true)}
                                className={`tactile-btn flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-xs font-medium cursor-pointer ${
                                  selfieCaptured
                                    ? 'border-[#15803D] bg-[#15803D]/10 text-[#15803D]'
                                    : 'border-[#E7E1D8] bg-[#FAF8F5] text-[#18181B] hover:bg-[#F3EFE9]'
                                }`}
                              >
                                <Camera className="h-4 w-4" aria-hidden="true" />
                                <span>
                                  {selfieCaptured
                                    ? 'Biometria Facial Validada'
                                    : 'Capturar Biometria Facial'}
                                </span>
                              </button>
                            </div>

                            {kycError && (
                              <p className="text-xs font-medium text-[#B91C1C]">{kycError}</p>
                            )}

                            <button
                              type="button"
                              disabled={kycLoading}
                              onClick={handleVerifyKyc}
                              className="tactile-btn w-full rounded-lg bg-[#9A742E] px-4 py-2.5 text-xs font-semibold text-[#FAF8F5] hover:bg-[#826023] disabled:opacity-60 cursor-pointer"
                            >
                              {kycLoading
                                ? 'Validando junto ao motor PLD...'
                                : 'Validar Identidade Agora'}
                            </button>
                          </div>
                        ) : (
                          <div className="mt-3 rounded-lg bg-[#F3EFE9] px-3.5 py-2.5 text-xs text-[#18181B]">
                            Protocolo PLD:{' '}
                            <span className="font-mono font-semibold">{kycReference}</span> · Verificação documental e prova de vida concluídas.
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-4 text-xs text-[#52525B]">
                        <strong className="text-[#18181B]">02. Conformidade Simplificada:</strong> Pedido até R$ 10.000,00 dispensado de biometria facial prévia.
                      </div>
                    )}

                    <div className="rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-5">
                      <h3 className="text-sm font-semibold text-[#18181B]">
                        03. Logística de Alto Valor e Custódia
                      </h3>
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setDeliveryMode('entrega_segurada')}
                          className={`tactile-btn flex flex-col items-start rounded-lg border p-3.5 text-left cursor-pointer ${
                            deliveryMode === 'entrega_segurada'
                              ? 'border-[#6B1D2F] bg-[#FAF8F5]'
                              : 'border-[#E7E1D8] bg-[#FFFFFF] hover:bg-[#FAF8F5]'
                          }`}
                        >
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#18181B]">
                            <Truck className="h-4 w-4 text-[#9A742E]" aria-hidden="true" />
                            <span>Transporte Blindado</span>
                          </div>
                          <p className="mt-1 text-[11px] text-[#52525B]">
                            Embalagem neutra, seguro 100% NF-e e recebimento com token SMS + documento.
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeliveryMode('cofre_custodia')}
                          className={`tactile-btn flex flex-col items-start rounded-lg border p-3.5 text-left cursor-pointer ${
                            deliveryMode === 'cofre_custodia'
                              ? 'border-[#6B1D2F] bg-[#FAF8F5]'
                              : 'border-[#E7E1D8] bg-[#FFFFFF] hover:bg-[#FAF8F5]'
                          }`}
                        >
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#18181B]">
                            <Building2 className="h-4 w-4 text-[#9A742E]" aria-hidden="true" />
                            <span>Custódia em Cofre</span>
                          </div>
                          <p className="mt-1 text-[11px] text-[#52525B]">
                            Guarda segregada em cofre terceirizado auditado em São Paulo, sem entrega física.
                          </p>
                        </button>
                      </div>
                      <p className="mt-3 font-mono text-[11px] text-[#52525B] tabular-nums">
                        Seguro Total Incluso: {formatBrl(subtotal)} (100% do valor da Nota Fiscal · R$ 0,00 adicional)
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-5">
                      <h3 className="text-sm font-semibold text-[#18181B]">
                        04. Forma de Liquidação
                      </h3>
                      <div className="mt-3 grid grid-cols-2 gap-2.5">
                        {(
                          [
                            {id: 'PIX', label: 'PIX Instantâneo'},
                            {id: 'TED', label: 'TED Alto Valor'},
                            {id: 'CARTAO', label: 'Cartão (Antifraude)'},
                            ...(customerMode === 'B2B'
                              ? [{id: 'FATURAMENTO_B2B' as const, label: 'Faturamento B2B'}]
                              : []),
                          ] as Array<{
                            id: 'PIX' | 'TED' | 'CARTAO' | 'FATURAMENTO_B2B';
                            label: string;
                          }>
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setPaymentMethod(m.id)}
                            className={`tactile-btn rounded-lg border px-3 py-2.5 text-xs font-medium cursor-pointer ${
                              paymentMethod === m.id
                                ? 'border-[#18181B] bg-[#18181B] text-[#FAF8F5]'
                                : 'border-[#E7E1D8] bg-[#FAF8F5] text-[#18181B] hover:bg-[#F3EFE9]'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      {paymentMethod === 'PIX' && (
                        <div className="mt-4 flex items-center justify-between gap-4 rounded-lg border border-[#E7E1D8] bg-[#FAF8F5] p-3.5">
                          <div className="flex items-center gap-3.5">
                            <svg
                              width="52"
                              height="52"
                              viewBox="0 0 56 56"
                              aria-label="QR Code PIX"
                              className="shrink-0"
                            >
                              <rect width="56" height="56" fill="#FFFFFF" stroke="#E7E1D8" />
                              <rect x="6" y="6" width="14" height="14" fill="#18181B" />
                              <rect x="36" y="6" width="14" height="14" fill="#18181B" />
                              <rect x="6" y="36" width="14" height="14" fill="#18181B" />
                              <rect x="24" y="24" width="8" height="8" fill="#9A742E" />
                              <rect x="36" y="36" width="6" height="6" fill="#18181B" />
                              <rect x="44" y="44" width="6" height="6" fill="#18181B" />
                            </svg>
                            <div className="text-xs">
                              <p className="font-semibold text-[#18181B]">
                                Aprovação imediata via PIX
                              </p>
                              <p className="mt-0.5 font-mono text-[11px] text-[#52525B]">
                                CNPJ 44.819.203/0001-90
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={handleCopyPix}
                            className="tactile-btn inline-flex items-center gap-1.5 rounded-lg border border-[#E7E1D8] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F3EFE9] shrink-0 cursor-pointer"
                          >
                            {pixCopied ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                                <span>Copiado</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Copiar CNPJ</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {paymentMethod === 'TED' && (
                        <div className="mt-4 rounded-lg border border-[#E7E1D8] bg-[#FAF8F5] p-3.5 text-xs text-[#3F3F46]">
                          Banco 341 · Ag 0910 · CC 44819-2 · Favorecido Lapidação de Diamantes e Comércio Tanfra Ltda · Envie na mesma titularidade do CPF/CNPJ informado.
                        </div>
                      )}
                    </div>

                    {submitError && (
                      <div className="rounded-lg border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-4 py-3 text-xs font-medium text-[#991B1B]">
                        {submitError}
                      </div>
                    )}
                  </motion.form>
                )}

                {step === 'confirmed' && confirmedOrder && (
                  <motion.div
                    key="step-confirmed"
                    initial={{opacity: 0, y: 6}}
                    animate={{opacity: 1, y: 0}}
                    exit={{opacity: 0, y: -6}}
                    transition={{duration: 0.2, ease: EASE_OUT_QUINT}}
                    className="space-y-6"
                  >
                    <div className="rounded-xl border border-[#15803D]/30 bg-[#FFFFFF] p-6">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#15803D]">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>Liquidação Confirmada e NF-e Emitida</span>
                      </div>
                      <h3 className="mt-2 font-display text-2xl font-semibold text-[#18181B]">
                        Pedido {confirmedOrder.orderId}
                      </h3>
                      <p className="mt-1 font-mono text-xs text-[#52525B]">
                        {confirmedOrder.nfeNumber} · Titular {confirmedOrder.customerName} (
                        {confirmedOrder.customerDocument})
                      </p>

                      <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-[#F0ECE4] pt-4 text-xs">
                        <div>
                          <dt className="text-[#71717A]">Valor Liquidado</dt>
                          <dd className="mt-0.5 font-mono font-semibold text-[#18181B] tabular-nums">
                            {formatBrl(confirmedOrder.totalBrl)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#71717A]">Status Logístico</dt>
                          <dd className="mt-0.5 font-semibold text-[#18181B]">
                            {confirmedOrder.deliveryStatus}
                          </dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-[#71717A]">Token SMS de Entrega Autenticada</dt>
                          <dd className="mt-1 inline-block rounded border border-[#E7E1D8] bg-[#FAF8F5] px-3 py-1 font-mono text-sm font-semibold tracking-widest text-[#9A742E]">
                            {confirmedOrder.deliveryToken}
                          </dd>
                        </div>
                      </dl>

                      <div className="mt-5 border-t border-[#F0ECE4] pt-4">
                        <p className="text-xs font-semibold text-[#18181B]">
                          Números de Série Vinculados ao Passaporte Digital:
                        </p>
                        <ul className="mt-2 space-y-1.5 text-xs">
                          {confirmedOrder.items.map((it) => (
                            <li key={it.productId} className="text-[#3F3F46]">
                              {it.name} —{' '}
                              <span className="font-mono font-medium text-[#18181B]">
                                {it.serialNumbers.join(', ')}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setStep('cart');
                        setConfirmedOrder(null);
                        onClose();
                        onGoToPassport();
                      }}
                      className="tactile-btn w-full rounded-lg bg-[#6B1D2F] px-5 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#541524] cursor-pointer"
                    >
                      Abrir Passaporte Digital e Rastreamento
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Drawer Footer */}
            {items.length > 0 && step !== 'confirmed' && (
              <div className="border-t border-[#E7E1D8] bg-[#FFFFFF] px-6 py-5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#52525B]">Total com Seguro 100% Incluso</span>
                  <span className="font-mono text-lg font-semibold text-[#18181B] tabular-nums">
                    <AnimatedNumber value={subtotal} formatter={formatBrl} />
                  </span>
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#71717A]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#9A742E]" aria-hidden="true" />
                  <span>
                    {requiresKyc
                      ? 'Operação > R$ 10.000: verificação KYC/PLD obrigatória na próxima etapa'
                      : 'Emissão imediata de Passaporte Digital vinculado ao CPF/CNPJ'}
                  </span>
                </p>

                <div className="mt-4 flex gap-3">
                  {step === 'checkout' && (
                    <button
                      type="button"
                      onClick={() => setStep('cart')}
                      className="tactile-btn rounded-lg border border-[#E7E1D8] px-4 py-3 text-xs font-medium text-[#18181B] hover:bg-[#F3EFE9] cursor-pointer"
                    >
                      Voltar
                    </button>
                  )}

                  {step === 'cart' ? (
                    <button
                      type="button"
                      onClick={handleStartCheckout}
                      className="tactile-btn flex-1 rounded-lg bg-[#6B1D2F] px-5 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#541524] cursor-pointer"
                    >
                      {hasBullion
                        ? 'Travar Cotação por 10 min e Avançar'
                        : 'Avançar para Checkout'}
                    </button>
                  ) : (
                    <button
                      type="submit"
                      form="checkout-form"
                      disabled={submitting}
                      className="tactile-btn flex-1 rounded-lg bg-[#6B1D2F] px-5 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#541524] disabled:opacity-60 cursor-pointer"
                    >
                      {submitting
                        ? 'Emitindo NF-e e Passaporte...'
                        : 'Confirmar Pagamento e Emitir Passaporte'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
