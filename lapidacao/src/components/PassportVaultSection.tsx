import {useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {ShieldCheck, KeyRound, Truck, Lock, CheckCircle2} from 'lucide-react';
import type {AuditEntry, OrderRecord, PassportAsset} from '../types/catalog';
import {formatBrl, formatDateTime} from '../utils/format';

interface PassportVaultSectionProps {
  assets: PassportAsset[];
  orders: OrderRecord[];
  auditLogs: AuditEntry[];
  onDeliveryConfirmed: () => void;
  onNotify?: (title: string, description?: string) => void;
}

const TAB_SPRING = {type: 'spring' as const, stiffness: 460, damping: 38};
const EASE_OUT_QUINT = [0.23, 1, 0.32, 1] as const;

export function PassportVaultSection({
  assets,
  orders,
  auditLogs,
  onDeliveryConfirmed,
  onNotify,
}: PassportVaultSectionProps) {
  const [tab, setTab] = useState<'passports' | 'logistics' | 'audit'>('passports');
  const [tokenInputs, setTokenInputs] = useState<Record<string, string>>({});
  const [deliveryFeedback, setDeliveryFeedback] = useState<Record<string, string>>({});

  const handleConfirmDelivery = async (orderId: string) => {
    const token = tokenInputs[orderId] || '';
    try {
      const res = await fetch(`/api/orders/${orderId}/confirm-delivery`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({token}),
      });
      const data = await res.json();
      if (!res.ok) {
        setDeliveryFeedback((prev) => ({...prev, [orderId]: data.error || 'Token inválido.'}));
      } else {
        setDeliveryFeedback((prev) => ({
          ...prev,
          [orderId]: 'Recebimento autenticado com sucesso.',
        }));
        onNotify?.('Entrega autenticada', `Pedido ${orderId} confirmado com token SMS.`);
        onDeliveryConfirmed();
      }
    } catch {
      setDeliveryFeedback((prev) => ({...prev, [orderId]: 'Falha de comunicação.'}));
    }
  };

  return (
    <section className="mx-auto max-w-[1280px] px-6 py-14">
      <div className="flex flex-col gap-6 border-b border-[#E7E1D8] pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wider uppercase text-[#6B1D2F]">
            Custódia, Rastreabilidade e Governança
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold text-[#18181B] sm:text-4xl">
            Passaporte Digital e Logística Segurada
          </h2>
        </div>

        <div className="inline-flex rounded-lg bg-[#F3EFE9] p-1 w-fit">
          {(
            [
              {id: 'passports', label: `Passaportes (${assets.length})`},
              {id: 'logistics', label: `Entregas (${orders.length})`},
              {id: 'audit', label: 'Auditoria Imutável'},
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`tactile-btn relative rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-[#18181B]' : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="passport-tab-pill"
                    transition={TAB_SPRING}
                    className="absolute inset-0 rounded-md bg-[#FFFFFF] shadow-xs"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {tab === 'passports' && (
          <motion.div
            key="tab-passports"
            initial={{opacity: 0, y: 6}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -4}}
            transition={{duration: 0.18, ease: EASE_OUT_QUINT}}
            className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2"
          >
            {assets.map((asset) => (
              <article
                key={asset.passportId + asset.serialNumber}
                className="rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-6 transition-shadow duration-200 hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-4 border-b border-[#F0ECE4] pb-4">
                  <div>
                    <p className="font-mono text-xs font-medium text-[#6B1D2F]">
                      {asset.passportId}
                    </p>
                    <h3 className="mt-1 text-lg font-semibold text-[#18181B]">
                      {asset.productName}
                    </h3>
                  </div>
                  <ShieldCheck className="h-5 w-5 shrink-0 text-[#9A742E]" aria-hidden="true" />
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <dt className="text-[#71717A]">Número de Série</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-[#18181B]">
                      {asset.serialNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#71717A]">Titular Vinculado</dt>
                    <dd className="mt-0.5 font-semibold text-[#18181B]">
                      {asset.ownerName} ({asset.ownerDocument})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#71717A]">Modalidade</dt>
                    <dd className="mt-0.5 font-medium text-[#18181B]">
                      {asset.custodyMode === 'cofre_custodia'
                        ? asset.vaultLocation || 'Cofre Terceirizado'
                        : 'Posse Física Segurada'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#71717A]">Valor de Aquisição</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-[#18181B] tabular-nums">
                      {formatBrl(asset.purchasePriceBrl)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex items-center justify-between border-t border-[#F0ECE4] pt-4 text-xs text-[#52525B]">
                  <span>Registrado em {formatDateTime(asset.acquiredAt)}</span>
                  <span className="font-medium text-[#18181B]">
                    {asset.boughtBack ? 'Liquidado via Recompra' : 'Propriedade Ativa'}
                  </span>
                </div>
              </article>
            ))}
          </motion.div>
        )}

        {tab === 'logistics' && (
          <motion.div
            key="tab-logistics"
            initial={{opacity: 0, y: 6}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -4}}
            transition={{duration: 0.18, ease: EASE_OUT_QUINT}}
            className="mt-8 space-y-6"
          >
            {orders.map((order) => (
              <article
                key={order.orderId}
                className="rounded-xl border border-[#E7E1D8] bg-[#FFFFFF] p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F0ECE4] pb-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#71717A]">
                      <span className="font-mono font-semibold text-[#18181B]">
                        {order.orderId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{order.nfeNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span>{order.paymentMethod}</span>
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-[#18181B]">
                      {order.customerName} ({order.customerDocument})
                    </h3>
                  </div>

                  <div className="text-right">
                    <span className="block text-[11px] text-[#71717A]">Seguro 100% NF-e</span>
                    <span className="font-mono text-base font-semibold text-[#18181B] tabular-nums">
                      {formatBrl(order.insuredValueBrl)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="space-y-2 text-xs lg:col-span-7">
                    <div className="flex items-center gap-2 font-semibold text-[#18181B]">
                      <Truck className="h-4 w-4 text-[#9A742E]" aria-hidden="true" />
                      <span>Status: {order.deliveryStatus}</span>
                    </div>
                    <p className="text-[#52525B]">
                      Embalagem neutra sem identificação externa · Conferência de documento oficial obrigatória no ato da entrega.
                    </p>
                    <ul className="mt-2 space-y-1 text-[#3F3F46]">
                      {order.items.map((it) => (
                        <li key={it.productId}>
                          {it.quantity}× {it.name} — Série:{' '}
                          <span className="font-mono font-medium text-[#18181B]">
                            {it.serialNumbers.join(', ')}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {order.deliveryStatus !== 'Entregue Autenticado' &&
                  order.deliveryStatus !== 'Em Custódia no Cofre' ? (
                    <div className="rounded-lg border border-[#E7E1D8] bg-[#FAF8F5] p-4 lg:col-span-5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#18181B]">
                          <KeyRound className="h-3.5 w-3.5 text-[#9A742E]" aria-hidden="true" />
                          Validar Recebimento
                        </span>
                        <span className="font-mono text-[11px] text-[#71717A]">
                          Token SMS: {order.deliveryToken}
                        </span>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <input
                          type="text"
                          value={tokenInputs[order.orderId] ?? ''}
                          onChange={(e) =>
                            setTokenInputs((prev) => ({
                              ...prev,
                              [order.orderId]: e.target.value,
                            }))
                          }
                          placeholder="Digite o token SMS"
                          aria-label={`Token SMS para pedido ${order.orderId}`}
                          className="flex-1 rounded-lg border border-[#E7E1D8] bg-[#FFFFFF] px-3 py-2 font-mono text-xs text-[#18181B] focus:border-[#6B1D2F]"
                        />
                        <button
                          type="button"
                          onClick={() => handleConfirmDelivery(order.orderId)}
                          className="tactile-btn rounded-lg bg-[#6B1D2F] px-3.5 py-2 text-xs font-medium text-[#FAF8F5] hover:bg-[#541524] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Autenticar
                        </button>
                      </div>
                      {deliveryFeedback[order.orderId] && (
                        <p className="mt-2 text-[11px] font-medium text-[#6B1D2F]">
                          {deliveryFeedback[order.orderId]}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-lg border border-[#15803D]/30 bg-[#15803D]/5 px-4 py-3 text-xs font-medium text-[#15803D] lg:col-span-5">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {order.deliveryStatus === 'Em Custódia no Cofre'
                          ? 'Ativo auditado e custodiado em cofre de alta segurança.'
                          : 'Entrega autenticada com token SMS e documento oficial.'}
                      </span>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </motion.div>
        )}

        {tab === 'audit' && (
          <motion.div
            key="tab-audit"
            initial={{opacity: 0, y: 6}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -4}}
            transition={{duration: 0.18, ease: EASE_OUT_QUINT}}
            className="mt-8 overflow-hidden rounded-xl border border-[#E7E1D8] bg-[#FFFFFF]"
          >
            <div className="flex items-center justify-between border-b border-[#E7E1D8] px-6 py-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#18181B]">
                <Lock className="h-4 w-4 text-[#9A742E]" aria-hidden="true" />
                <span>Registro Imutável de Cotações, KYC/PLD e Faturamento</span>
              </div>
              <span className="text-xs text-[#71717A] tabular-nums">{auditLogs.length} eventos</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E7E1D8] bg-[#FAF8F5] text-[#52525B]">
                  <tr>
                    <th className="px-6 py-3 font-medium">Data / Hora</th>
                    <th className="px-6 py-3 font-medium">Evento</th>
                    <th className="px-6 py-3 font-medium">Origem</th>
                    <th className="px-6 py-3 font-medium">Descrição</th>
                    <th className="px-6 py-3 font-medium">Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE4]">
                  {auditLogs.map((entry) => (
                    <tr key={entry.id} className="hover:bg-[#FAF8F5]/70">
                      <td className="px-6 py-3 font-mono text-[#52525B] whitespace-nowrap tabular-nums">
                        {formatDateTime(entry.timestamp)}
                      </td>
                      <td className="px-6 py-3 font-mono font-medium text-[#18181B] whitespace-nowrap">
                        {entry.eventType}
                      </td>
                      <td className="px-6 py-3 text-[#3F3F46] whitespace-nowrap">{entry.actor}</td>
                      <td className="px-6 py-3 text-[#18181B]">{entry.summary}</td>
                      <td className="px-6 py-3 font-mono text-[11px] text-[#71717A] whitespace-nowrap">
                        {entry.hash}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
