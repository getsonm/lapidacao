export type ProductCategory = 'bullion' | 'jewelry' | 'gemstone';

export type CustomerMode = 'B2C' | 'B2B';

export type CertificationLab = 'GIA' | 'IGI' | 'IBGM' | 'LBMA';

export interface QuoteSnapshot {
  xauUsdPerOz: number;
  usdBrl: number;
  goldBrlPerGram24k: number;
  goldBrlPerGram18k: number;
  changePct24h: number;
  updatedAt: string;
  nextRefreshAt: string;
  source: string;
}

export interface PriceLock {
  lockId: string;
  quote: QuoteSnapshot;
  createdAt: string;
  expiresAt: string;
}

export interface GemologicalSpecs {
  carat: number;
  color: string;
  clarity: 'FL' | 'IF' | 'VVS1' | 'VVS2' | 'VS1';
  cut: 'Ideal' | 'Excelente' | 'Esmeralda' | 'Oval' | 'Brilhante';
  shape: 'Redondo' | 'Esmeralda' | 'Oval' | 'Cushion';
  origin: 'Brasil' | 'Colômbia' | 'África do Sul' | 'Suíça' | 'Sri Lanka';
  certification: CertificationLab;
  fluorescence?: string;
}

export interface AssayCertificate {
  issuer: CertificationLab;
  reportNumber: string;
  issuedAt: string;
  purityOrGrade: string;
  assayMethod: string;
  inscriptionId: string;
  hash: string;
}

export interface ProductDimensionsMm {
  width: number;
  height: number;
  depth?: number;
  label: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  category: ProductCategory;
  image: string;
  imageCropClass?: string;
  dynamicGoldLinked: boolean;
  weightGrams?: number;
  purity?: string;
  spreadPct?: number;
  fixedPriceBrl?: number;
  b2bDiscountPct: number;
  availability: 'Pronta Entrega' | 'Custódia Imediata' | 'Peça Única';
  description: string;
  dimensionsMm: ProductDimensionsMm;
  gemSpecs?: GemologicalSpecs;
  certificate: AssayCertificate;
  highlights: string[];
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedRingSize?: number;
}

export interface OrderRecord {
  orderId: string;
  nfeNumber: string;
  createdAt: string;
  customerName: string;
  customerDocument: string;
  customerType: CustomerMode;
  paymentMethod: 'PIX' | 'TED' | 'CARTAO' | 'FATURAMENTO_B2B';
  deliveryMode: 'entrega_segurada' | 'cofre_custodia';
  insuredValueBrl: number;
  insuranceFeeBrl: number;
  totalBrl: number;
  kycVerified: boolean;
  kycReference?: string;
  priceLockId?: string;
  deliveryToken: string;
  deliveryStatus:
    | 'Preparando Embalagem Neutra'
    | 'Em Transporte Blindado'
    | 'Entregue Autenticado'
    | 'Em Custódia no Cofre';
  items: Array<{
    productId: string;
    name: string;
    quantity: number;
    unitPriceBrl: number;
    serialNumbers: string[];
  }>;
}

export interface PassportAsset {
  passportId: string;
  serialNumber: string;
  productId: string;
  productName: string;
  category: ProductCategory;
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

export interface AuditEntry {
  id: string;
  timestamp: string;
  eventType:
    | 'COTACAO'
    | 'TRAVA_PRECO'
    | 'KYC_PLD'
    | 'PEDIDO_NF'
    | 'ENTREGA_AUTENTICADA'
    | 'RECOMPRA';
  actor: string;
  summary: string;
  hash: string;
}
