import {useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {CheckCircle2, ArrowRight, ShieldCheck} from 'lucide-react';
import type {PassportAsset, QuoteSnapshot} from '../types/catalog';
import {formatBrl, formatDateTime} from '../utils/format';
import {AnimatedNumber} from './AnimatedNumber';

interface BuybackSectionProps {
  assets: PassportAsset[];
  quote: QuoteSnapshot;
  onBuybackCompleted: () => void;
  onNotify?: (title: string, description?: string) => void;
}

interface BuybackQuoteResponse {
  serialNumber: string;
  productName: string;
  weightGrams: number;
  spotPerGramBrl: number;
  spreadPct: number;
  buybackOfferBrl: number;
  validUntil: string;
}

const EASE_OUT_QUINT = [0.23, 1, 0.32, 1] as const;

export function BuybackSection({
  assets,
  quote,
  onBuybackCompleted,
  onNotify,
}: BuybackSectionProps) {
  const eligibleAssets = assets.filter((a) => a.buybackEligible && !a.boughtBack);
  const settledAssets = assets.filter((a) => a.boughtBack);

  const [selectedSerial, setSelectedSerial] = useState<string>(
    eligibleAssets[0]?.serialNumber ?? ''
  );
  const [buybackQuote, setBuybackQuote] = useState<BuybackQuoteResponse | null>(null);
  const [pixKey, setPixKey] = useState('');
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    protocol: string;
    serialNumber: string;
    settledBrl: number;
  } | null>(null);

  const handleRequestQuote = async (serial: string) => {
    setError(null);
    setReceipt(null);
    setSelectedSerial(serial);
    setLoadingQuote(true);
    try {
      const res = await fetch('/api/buyback/quote', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({serialNumber: serial}),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Não foi possível gerar cotação de recompra.');
      } else {
        setBuybackQuote(data);
        onNotify?.(
          'Cotação firme emitida',
          `Oferta garantida de ${formatBrl(data.buybackOfferBrl)} para série ${data.serialNumber}.`
        );
      }
    } catch {
      setError('Erro ao consultar mesa de recompra.');
    } finally {
      setLoadingQuote(false);
    }
  };

  const handleExecuteBuyback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buybackQuote) return;
    setError(null);
    setExecuting(true);
    try {
      const res = await fetch('/api/buyback/execute', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          serialNumber: buybackQuote.serialNumber,
          payoutPixKey: pixKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Erro ao confirmar recompra.');
      } else {
        setReceipt(data);
        setBuybackQuote(null);
        setPixKey('');
        onNotify?.(
          'Recompra liquidada',
          `Protocolo ${data.protocol} · ${formatBrl(data.settledBrl)} enviado via PIX.`
        );
        onBuybackCompleted();
      }
    } catch {
      setError('Falha ao liquidar operação de recompra.');
    } finally {
      setExecuting(false);
    }
  };

  return (
    <section className="mx-auto max-w-[1280px] px-6 py-14">
      <div className="border-b border-[#E7E1D8] pb-8">
        <p className="text-xs font-medium tracking-wider uppercase text-[#6B1D2F]">
          Liquidez Garantida · Mesa de Operações Lapidação de Diamantes e Comércio Tanfra
        </p>
        <h2 className="mt-2 font-display text-3xl font-semibold text-[#18181B] sm:text-4xl">
          Programa de Recompra de Ouro Físico
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-[#52525B]">
          Venda de volta barras e moedas adquiridas na plataforma com base na cotação instantânea 24k ({formatBrl(quote.goldBrlPerGram24k)}/g), com liquidação via PIX na mesma titularidade.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Eligible Portfolio */}
        <div className="space-y-4 lg:col-span-7">
          <h3 className="text-sm font-semibold text-[#18181B]">
            Barras Elegíveis no Seu Passaporte Digital
          </h3>

          {eligibleAssets.length === 0 ? (
            <div className="rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-8 text-sm text-[#52525B]">
              Nenhuma barra ativa disponível para recompra neste momento. Adquira barras 24k no catálogo para habilitar liquidez imediata.
            </div>
          ) : (
            <div className="space-y-4">
              {eligibleAssets.map((asset) => {
                const estSpot = (asset.weightGrams || 31.1035) * quote.goldBrlPerGram24k * 0.982;
                const isSelected = selectedSerial === asset.serialNumber;
                return (
                  <div
                    key={asset.serialNumber}
                    className={`rounded-xl border bg-[#FFFFFF] p-6 transition-colors duration-200 ${
                      isSelected ? 'border-[#6B1D2F]' : 'border-[#E7E1D8]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="font-mono text-xs text-[#71717A]">
                          Série {asset.serialNumber} · Passaporte {asset.passportId}
                        </p>
                        <h4 className="mt-1 text-base font-semibold text-[#18181B]">
                          {asset.productName}
                        </h4>
                        <p className="mt-1 text-xs text-[#52525B]">
                          {asset.custodyMode === 'cofre_custodia'
                            ? asset.vaultLocation || 'Custódia em Cofre'
                            : 'Posse Física Segurada'}{' '}
                          · Adquirido em {formatDateTime(asset.acquiredAt)}
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="block text-[11px] text-[#71717A]">
                          Estimativa Recompra
                        </span>
                        <span className="font-mono text-lg font-semibold text-[#18181B] tabular-nums">
                          <AnimatedNumber value={estSpot} formatter={formatBrl} />
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0ECE4] pt-4">
                      <span className="text-xs text-[#52525B]">
                        Spread institucional fixo de 1,8% sobre o spot 24k
                      </span>
                      <button
                        type="button"
                        disabled={loadingQuote}
                        onClick={() => handleRequestQuote(asset.serialNumber)}
                        className="tactile-btn inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-4 py-2 text-xs font-medium text-[#FAF8F5] hover:bg-[#6B1D2F] cursor-pointer"
                      >
                        <span>Solicitar Cotação Firme</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {settledAssets.length > 0 && (
            <div className="pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#71717A]">
                Operações de Recompra Liquidadas
              </h4>
              <ul className="mt-3 space-y-2">
                {settledAssets.map((a) => (
                  <li
                    key={a.serialNumber}
                    className="flex items-center justify-between rounded-lg border border-[#E7E1D8] bg-[#F3EFE9]/60 px-4 py-3 text-xs"
                  >
                    <span className="font-medium text-[#18181B]">
                      {a.productName} ({a.serialNumber})
                    </span>
                    <span className="font-mono text-[#15803D]">Recompra Liquidada</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right: Firm Quote & Settlement Card */}
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-6">
            <h3 className="font-display text-2xl font-semibold text-[#18181B]">
              Mesa de Liquidação
            </h3>
            <p className="mt-1 text-xs text-[#52525B]">
              Selecione uma barra ao lado para travar o valor de recompra e informar sua chave PIX titular.
            </p>

            <AnimatePresence mode="wait">
              {receipt ? (
                <motion.div
                  key="buyback-receipt"
                  initial={{opacity: 0, y: 6}}
                  animate={{opacity: 1, y: 0}}
                  exit={{opacity: 0, y: -4}}
                  transition={{duration: 0.2, ease: EASE_OUT_QUINT}}
                  className="mt-6 rounded-xl border border-[#15803D]/30 bg-[#15803D]/5 p-5"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#15803D]">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Recompra Executada</span>
                  </div>
                  <p className="mt-2 font-mono text-sm font-semibold text-[#18181B]">
                    Protocolo {receipt.protocol}
                  </p>
                  <p className="mt-1 text-xs text-[#3F3F46]">
                    Série {receipt.serialNumber} liquidada em{' '}
                    <strong className="font-mono tabular-nums">
                      {formatBrl(receipt.settledBrl)}
                    </strong>{' '}
                    via PIX.
                  </p>
                </motion.div>
              ) : buybackQuote ? (
                <motion.form
                  key="buyback-form"
                  onSubmit={handleExecuteBuyback}
                  initial={{opacity: 0, y: 6}}
                  animate={{opacity: 1, y: 0}}
                  exit={{opacity: 0, y: -4}}
                  transition={{duration: 0.2, ease: EASE_OUT_QUINT}}
                  className="mt-6 space-y-5"
                >
                  <div className="rounded-lg border border-[#E7E1D8] bg-[#FAF8F5] p-4">
                    <p className="text-xs text-[#71717A]">{buybackQuote.productName}</p>
                    <p className="mt-0.5 font-mono text-xs text-[#18181B]">
                      Série {buybackQuote.serialNumber} · {buybackQuote.weightGrams}g
                    </p>
                    <div className="mt-4 flex items-baseline justify-between border-t border-[#E7E1D8] pt-3">
                      <span className="text-xs font-medium text-[#52525B]">
                        Valor Líquido Ofertado
                      </span>
                      <span className="font-mono text-2xl font-semibold text-[#18181B] tabular-nums">
                        <AnimatedNumber
                          value={buybackQuote.buybackOfferBrl}
                          formatter={formatBrl}
                        />
                      </span>
                    </div>
                  </div>

                  <label className="block">
                    <span className="block text-xs font-medium text-[#52525B]">
                      Chave PIX (Mesmo CPF/CNPJ do Passaporte)
                    </span>
                    <input
                      type="text"
                      required
                      value={pixKey}
                      onChange={(e) => setPixKey(e.target.value)}
                      placeholder="CPF, CNPJ ou e-mail cadastrado"
                      className="mt-1.5 w-full rounded-lg border border-[#E7E1D8] px-3.5 py-2.5 text-sm text-[#18181B] focus:border-[#6B1D2F]"
                    />
                  </label>

                  {error && <p className="text-xs font-medium text-[#B91C1C]">{error}</p>}

                  <button
                    type="submit"
                    disabled={executing}
                    className="tactile-btn w-full rounded-lg bg-[#6B1D2F] px-5 py-3 text-sm font-medium text-[#FAF8F5] hover:bg-[#541524] disabled:opacity-60 cursor-pointer"
                  >
                    {executing
                      ? 'Liquidando operação...'
                      : 'Confirmar Venda e Receber via PIX'}
                  </button>
                </motion.form>
              ) : (
                <motion.div
                  key="buyback-idle"
                  initial={{opacity: 0}}
                  animate={{opacity: 1}}
                  exit={{opacity: 0}}
                  transition={{duration: 0.16}}
                  className="mt-6 rounded-lg border border-dashed border-[#D4CFC7] p-6 text-center text-xs text-[#71717A]"
                >
                  <ShieldCheck className="mx-auto mb-2 h-5 w-5 text-[#9A742E]" aria-hidden="true" />
                  Clique em &ldquo;Solicitar Cotação Firme&rdquo; em qualquer barra elegível para visualizar a oferta garantida.
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
