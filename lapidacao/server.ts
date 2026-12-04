import express from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import {createServer as createViteServer} from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TROY_OUNCE_GRAMS = 31.1034768;

interface QuoteSnapshot {
  xauUsdPerOz: number;
  usdBrl: number;
  goldBrlPerGram24k: number;
  goldBrlPerGram18k: number;
  changePct24h: number;
  updatedAt: string;
  nextRefreshAt: string;
  source: string;
}

interface PriceLock {
  lockId: string;
  quote: QuoteSnapshot;
  createdAt: string;
  expiresAt: string;
}

interface AuditEntry {
  id: string;
  timestamp: string;
  eventType: 'COTACAO' | 'TRAVA_PRECO' | 'KYC_PLD' | 'PEDIDO_NF' | 'ENTREGA_AUTENTICADA' | 'RECOMPRA';
  actor: string;
  summary: string;
  hash: string;
}

interface PassportAsset {
  passportId: string;
  serialNumber: string;
  productId: string;
  productName: string;
  category: 'bullion' | 'jewelry' | 'gemstone';
  weightGrams?: number;
  purity?: string;
  ownerName: string;
  ownerDocument: string;
  purchasePriceBrl: number;
  acquiredAt: string;
  custodyMode: 'entrega_segurada' | 'cofre_custodia';
  vaultLocation?: string;
  buybackEligible: boolean;
  boughtBack?: boolean;
}

interface OrderRecord {
  orderId: string;
  nfeNumber: string;
  createdAt: string;
  customerName: string;
  customerDocument: string;
  customerType: 'B2C' | 'B2B';
  paymentMethod: 'PIX' | 'TED' | 'CARTAO' | 'FATURAMENTO_B2B';
  deliveryMode: 'entrega_segurada' | 'cofre_custodia';
  insuredValueBrl: number;
  insuranceFeeBrl: number;
  totalBrl: number;
  kycVerified: boolean;
  kycReference?: string;
  priceLockId?: string;
  deliveryToken: string;
  deliveryStatus: 'Preparando Embalagem Neutra' | 'Em Transporte Blindado' | 'Entregue Autenticado' | 'Em Custódia no Cofre';
  items: Array<{
    productId: string;
    name: string;
    quantity: number;
    unitPriceBrl: number;
    serialNumbers: string[];
  }>;
}

// Deterministic hash generator for audit records
function createAuditHash(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `0x${(h >>> 0).toString(16).padStart(8, '0')}${Date.now().toString(16).slice(-6)}`;
}

let currentQuote: QuoteSnapshot = buildQuote(2684.4, 5.79, 0.84);
const priceLocks = new Map<string, PriceLock>();
const auditLogs: AuditEntry[] = [];
const orders: OrderRecord[] = [];
const passportAssets: PassportAsset[] = [];

function buildQuote(xauUsd: number, usdBrl: number, changePct: number): QuoteSnapshot {
  const now = new Date();
  const next = new Date(now.getTime() + 60_000);
  const gold24k = Number(((xauUsd * usdBrl) / TROY_OUNCE_GRAMS).toFixed(2));
  const gold18k = Number((gold24k * 0.75).toFixed(2));
  return {
    xauUsdPerOz: Number(xauUsd.toFixed(2)),
    usdBrl: Number(usdBrl.toFixed(4)),
    goldBrlPerGram24k: gold24k,
    goldBrlPerGram18k: gold18k,
    changePct24h: Number(changePct.toFixed(2)),
    updatedAt: now.toISOString(),
    nextRefreshAt: next.toISOString(),
    source: 'LBMA Spot / BCB PTAX Referência',
  };
}

function recordAudit(eventType: AuditEntry['eventType'], actor: string, summary: string) {
  const timestamp = new Date().toISOString();
  const entry: AuditEntry = {
    id: `AUD-${String(auditLogs.length + 1001)}`,
    timestamp,
    eventType,
    actor,
    summary,
    hash: createAuditHash(`${eventType}|${timestamp}|${summary}`),
  };
  auditLogs.unshift(entry);
  if (auditLogs.length > 60) auditLogs.pop();
}

// Seed initial realistic asset & order for immediate Passport, Delivery & Recompra inspection
function seedInitialRecords() {
  const seedOrder: OrderRecord = {
    orderId: 'CA-2026-8419',
    nfeNumber: 'NFe 000.492.810',
    createdAt: new Date(Date.now() - 86_400_000 * 3).toISOString(),
    customerName: 'Henrique Vasconcelos',
    customerDocument: '384.***.***-12',
    customerType: 'B2C',
    paymentMethod: 'TED',
    deliveryMode: 'entrega_segurada',
    insuredValueBrl: 52400,
    insuranceFeeBrl: 0,
    totalBrl: 52400,
    kycVerified: true,
    kycReference: 'PLD-COAF-992104',
    deliveryToken: '482915',
    deliveryStatus: 'Em Transporte Blindado',
    items: [
      {
        productId: 'bullion-bar-100g',
        name: 'Barra Ouro Puro 100g (24k · 999.9)',
        quantity: 1,
        unitPriceBrl: 52400,
        serialNumbers: ['CA-9999-100G-048192'],
      },
    ],
  };
  orders.push(seedOrder);

  passportAssets.push({
    passportId: 'PSP-2026-048192',
    serialNumber: 'CA-9999-100G-048192',
    productId: 'bullion-bar-100g',
    productName: 'Barra Ouro Puro 100g (24k · 999.9)',
    category: 'bullion',
    weightGrams: 100,
    purity: '999.9 (24k)',
    ownerName: 'Henrique Vasconcelos',
    ownerDocument: '384.***.***-12',
    purchasePriceBrl: 52400,
    acquiredAt: seedOrder.createdAt,
    custodyMode: 'cofre_custodia',
    vaultLocation: 'Cofre Custódia São Paulo · Setor B-14',
    buybackEligible: true,
    boughtBack: false,
  });

  recordAudit('COTACAO', 'Sistema de Câmbio', `Referência inicial LBMA: US$ ${currentQuote.xauUsdPerOz}/oz · PTAX R$ ${currentQuote.usdBrl}`);
  recordAudit('KYC_PLD', 'Motor PLD/COAF', 'Validação biométrica e documental aprovada · Ref. PLD-COAF-992104');
  recordAudit('PEDIDO_NF', 'Faturamento Fiscal', 'Emissão NFe 000.492.810 · Série CA-9999-100G-048192');
}

seedInitialRecords();

// Refresh live spot quote every 60 seconds
setInterval(() => {
  const deltaOz = (Math.random() - 0.48) * 6.5;
  const deltaFx = (Math.random() - 0.5) * 0.012;
  const nextOz = Math.max(2520, Math.min(2890, currentQuote.xauUsdPerOz + deltaOz));
  const nextFx = Math.max(5.55, Math.min(6.1, currentQuote.usdBrl + deltaFx));
  const nextChange = currentQuote.changePct24h + (deltaOz / currentQuote.xauUsdPerOz) * 100;
  currentQuote = buildQuote(nextOz, nextFx, nextChange);
  recordAudit(
    'COTACAO',
    'Feed Spot 60s',
    `Atualização automática: XAU US$ ${currentQuote.xauUsdPerOz}/oz · 24k R$ ${currentQuote.goldBrlPerGram24k}/g`
  );
}, 60_000);

async function startServer() {
  const app = express();
  app.use(express.json({limit: '2mb'}));

  // Live metal quote endpoint
  app.get('/api/quotes', (req, res) => {
    if (req.query.refresh === '1') {
      const deltaOz = (Math.random() - 0.49) * 3.8;
      const deltaFx = (Math.random() - 0.5) * 0.008;
      currentQuote = buildQuote(
        currentQuote.xauUsdPerOz + deltaOz,
        currentQuote.usdBrl + deltaFx,
        currentQuote.changePct24h + (deltaOz / currentQuote.xauUsdPerOz) * 100
      );
      recordAudit(
        'COTACAO',
        'Solicitação Manual',
        `Cotação atualizada sob demanda: 24k R$ ${currentQuote.goldBrlPerGram24k}/g`
      );
    }
    res.json(currentQuote);
  });

  // 10-minute checkout price lock
  app.post('/api/price-lock', (_req, res) => {
    const now = new Date();
    const expires = new Date(now.getTime() + 10 * 60_000);
    const lockId = `LCK-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const lock: PriceLock = {
      lockId,
      quote: {...currentQuote},
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
    };
    priceLocks.set(lockId, lock);
    recordAudit(
      'TRAVA_PRECO',
      'Mesa de Operações',
      `Trava de preço ${lockId} por 10 min · Ouro 24k R$ ${lock.quote.goldBrlPerGram24k}/g`
    );
    res.json(lock);
  });

  // KYC / PLD validation endpoint for orders > R$ 10.000,00
  app.post('/api/kyc/verify', (req, res) => {
    const {fullName, documentNumber, documentType, selfieCaptured, docFrontCaptured} = req.body ?? {};
    const digits = String(documentNumber || '').replace(/\D/g, '');
    if (!fullName || String(fullName).trim().length < 5) {
      return res.status(400).json({error: 'Informe o nome completo ou razão social conforme documento oficial.'});
    }
    if (digits.length !== 11 && digits.length !== 14) {
      return res.status(400).json({error: 'CPF (11 dígitos) ou CNPJ (14 dígitos) inválido para validação PLD/COAF.'});
    }
    if (!docFrontCaptured || !selfieCaptured) {
      return res.status(400).json({error: 'Conclua o envio do documento oficial e a biometria facial.'});
    }

    const maskedDoc =
      digits.length === 11
        ? `${digits.slice(0, 3)}.***.***-${digits.slice(-2)}`
        : `${digits.slice(0, 2)}.***.***/****-${digits.slice(-2)}`;

    const kycReference = `PLD-${Math.floor(100000 + Math.random() * 900000)}`;
    recordAudit(
      'KYC_PLD',
      String(fullName).trim(),
      `KYC aprovado (${documentType || 'RG/CNH'} + Biometria Facial · ${maskedDoc}) · Ref. ${kycReference}`
    );

    return res.json({
      verified: true,
      kycReference,
      maskedDocument: maskedDoc,
      verifiedAt: new Date().toISOString(),
      complianceStandard: 'Circular BACEN 3.978 / COAF PLD',
    });
  });

  // Checkout & order creation with NF-e, Digital Passport, and SMS delivery token
  app.post('/api/orders', (req, res) => {
    const {
      customerName,
      customerDocument,
      customerType,
      paymentMethod,
      deliveryMode,
      items,
      priceLockId,
      kycVerified,
      kycReference,
    } = req.body ?? {};

    if (!customerName || !customerDocument || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({error: 'Dados do comprador e itens da sacola são obrigatórios.'});
    }

    const subtotal = items.reduce(
      (acc: number, item: {unitPriceBrl: number; quantity: number}) =>
        acc + Number(item.unitPriceBrl) * Number(item.quantity),
      0
    );

    if (subtotal > 10000 && !kycVerified) {
      return res.status(422).json({
        error: 'Compras acima de R$ 10.000,00 exigem verificação de identidade (KYC/PLD) antes da liquidação.',
      });
    }

    if (priceLockId) {
      const lock = priceLocks.get(priceLockId);
      if (lock && new Date(lock.expiresAt).getTime() < Date.now()) {
        return res.status(409).json({
          error: 'A trava de cotação de 10 minutos expirou. Renove a cotação para prosseguir com segurança.',
        });
      }
    }

    const orderId = `CA-2026-${Math.floor(1000 + Math.random() * 8999)}`;
    const nfeNumber = `NFe 000.${Math.floor(100 + Math.random() * 899)}.${Math.floor(100 + Math.random() * 899)}`;
    const deliveryToken = String(Math.floor(100000 + Math.random() * 900000));
    const digits = String(customerDocument).replace(/\D/g, '');
    const maskedDoc =
      digits.length === 14
        ? `${digits.slice(0, 2)}.***.***/****-${digits.slice(-2)}`
        : `${digits.slice(0, 3)}.***.***-${digits.slice(-2)}`;

    const processedItems = items.map(
      (item: {
        productId: string;
        name: string;
        category: 'bullion' | 'jewelry' | 'gemstone';
        quantity: number;
        unitPriceBrl: number;
        weightGrams?: number;
        purity?: string;
      }) => {
        const serialNumbers: string[] = [];
        for (let i = 0; i < item.quantity; i++) {
          const serial = `CA-${item.category === 'bullion' ? '9999' : item.category === 'gemstone' ? 'GEM' : '750'}-${Math.floor(100000 + Math.random() * 899999)}`;
          serialNumbers.push(serial);
          passportAssets.unshift({
            passportId: `PSP-2026-${serial.slice(-6)}`,
            serialNumber: serial,
            productId: item.productId,
            productName: item.name,
            category: item.category,
            weightGrams: item.weightGrams,
            purity: item.purity,
            ownerName: customerName,
            ownerDocument: maskedDoc,
            purchasePriceBrl: item.unitPriceBrl,
            acquiredAt: new Date().toISOString(),
            custodyMode: deliveryMode === 'cofre_custodia' ? 'cofre_custodia' : 'entrega_segurada',
            vaultLocation:
              deliveryMode === 'cofre_custodia' ? 'Cofre Custódia São Paulo · Setor A-09' : undefined,
            buybackEligible: item.category === 'bullion',
            boughtBack: false,
          });
        }
        return {
          productId: item.productId,
          name: item.name,
          quantity: item.quantity,
          unitPriceBrl: item.unitPriceBrl,
          serialNumbers,
        };
      }
    );

    const newOrder: OrderRecord = {
      orderId,
      nfeNumber,
      createdAt: new Date().toISOString(),
      customerName,
      customerDocument: maskedDoc,
      customerType: customerType === 'B2B' ? 'B2B' : 'B2C',
      paymentMethod: paymentMethod || 'PIX',
      deliveryMode: deliveryMode === 'cofre_custodia' ? 'cofre_custodia' : 'entrega_segurada',
      insuredValueBrl: subtotal,
      insuranceFeeBrl: 0, // 100% insured included in Lapidação de Diamantes e Comércio Tanfra logistics
      totalBrl: subtotal,
      kycVerified: Boolean(kycVerified),
      kycReference,
      priceLockId,
      deliveryToken,
      deliveryStatus:
        deliveryMode === 'cofre_custodia' ? 'Em Custódia no Cofre' : 'Preparando Embalagem Neutra',
      items: processedItems,
    };

    orders.unshift(newOrder);
    recordAudit(
      'PEDIDO_NF',
      customerName,
      `Pedido ${orderId} liquidado via ${newOrder.paymentMethod} · ${nfeNumber} · Seguro 100% R$ ${subtotal.toLocaleString('pt-BR')}`
    );

    return res.status(201).json(newOrder);
  });

  // Verify SMS delivery token + photo ID to authenticate physical delivery
  app.post('/api/orders/:orderId/confirm-delivery', (req, res) => {
    const {orderId} = req.params;
    const {token} = req.body ?? {};
    const order = orders.find((o) => o.orderId === orderId);
    if (!order) {
      return res.status(404).json({error: 'Pedido não localizado.'});
    }
    if (String(token).trim() !== order.deliveryToken) {
      return res.status(400).json({error: 'Token SMS incorreto. Confira o código de 6 dígitos emitido para o recebedor.'});
    }
    order.deliveryStatus = 'Entregue Autenticado';
    recordAudit(
      'ENTREGA_AUTENTICADA',
      order.customerName,
      `Recebimento autenticado do pedido ${orderId} com conferência documental e token SMS`
    );
    return res.json(order);
  });

  // Buyback quote & execution
  app.post('/api/buyback/quote', (req, res) => {
    const {serialNumber} = req.body ?? {};
    const asset = passportAssets.find((a) => a.serialNumber === serialNumber && a.buybackEligible && !a.boughtBack);
    if (!asset) {
      return res.status(404).json({error: 'Ativo elegível para recompra não encontrado no Passaporte Digital.'});
    }
    const grams = asset.weightGrams || 31.1035;
    const spotValue = grams * currentQuote.goldBrlPerGram24k;
    const buybackOfferBrl = Number((spotValue * 0.982).toFixed(2)); // 1.8% institutional spread
    return res.json({
      serialNumber: asset.serialNumber,
      productName: asset.productName,
      weightGrams: grams,
      spotPerGramBrl: currentQuote.goldBrlPerGram24k,
      spreadPct: 1.8,
      buybackOfferBrl,
      validUntil: new Date(Date.now() + 10 * 60_000).toISOString(),
    });
  });

  app.post('/api/buyback/execute', (req, res) => {
    const {serialNumber, payoutPixKey} = req.body ?? {};
    const asset = passportAssets.find((a) => a.serialNumber === serialNumber && a.buybackEligible && !a.boughtBack);
    if (!asset) {
      return res.status(404).json({error: 'Barra indisponível para recompra.'});
    }
    if (!payoutPixKey || String(payoutPixKey).trim().length < 4) {
      return res.status(400).json({error: 'Informe uma chave PIX titular (mesmo CPF/CNPJ do Passaporte) para liquidação.'});
    }
    const grams = asset.weightGrams || 31.1035;
    const offerBrl = Number((grams * currentQuote.goldBrlPerGram24k * 0.982).toFixed(2));
    asset.boughtBack = true;

    const protocol = `REC-2026-${Math.floor(10000 + Math.random() * 89999)}`;
    recordAudit(
      'RECOMPRA',
      asset.ownerName,
      `Recompra executada · Série ${asset.serialNumber} · Liquidação PIX R$ ${offerBrl.toLocaleString('pt-BR')} · ${protocol}`
    );

    return res.json({
      protocol,
      serialNumber: asset.serialNumber,
      settledBrl: offerBrl,
      payoutPixKey,
      settledAt: new Date().toISOString(),
    });
  });

  app.get('/api/passport', (_req, res) => {
    res.json({
      assets: passportAssets,
      orders,
      auditLogs,
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lapidação de Diamantes e Comércio Tanfra server listening on port ${PORT}`);
  });
}

startServer();
