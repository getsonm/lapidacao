import {ShoppingBag} from 'lucide-react';
import {motion} from 'motion/react';
import type {ProductCategory} from '../types/catalog';

export type ActiveSection = 'catalog' | 'buyback' | 'passport';

interface HeaderProps {
  activeSection: ActiveSection;
  selectedCategory: 'all' | ProductCategory;
  onNavigate: (section: ActiveSection, categoryFilter?: 'all' | ProductCategory) => void;
  cartCount: number;
  onOpenCart: () => void;
}

const SPRING_TAB = {type: 'spring' as const, stiffness: 460, damping: 38};

export function Header({
  activeSection,
  selectedCategory,
  onNavigate,
  cartCount,
  onOpenCart,
}: HeaderProps) {
  const navItems: Array<{
    id: string;
    label: string;
    isActive: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'bullion',
      label: 'Ouro Físico',
      isActive: activeSection === 'catalog' && selectedCategory === 'bullion',
      onClick: () => onNavigate('catalog', 'bullion'),
    },
    {
      id: 'jewelry',
      label: 'Joalheria',
      isActive: activeSection === 'catalog' && selectedCategory === 'jewelry',
      onClick: () => onNavigate('catalog', 'jewelry'),
    },
    {
      id: 'gemstone',
      label: 'Gemas 4Cs',
      isActive: activeSection === 'catalog' && selectedCategory === 'gemstone',
      onClick: () => onNavigate('catalog', 'gemstone'),
    },
    {
      id: 'buyback',
      label: 'Recompra',
      isActive: activeSection === 'buyback',
      onClick: () => onNavigate('buyback'),
    },
    {
      id: 'passport',
      label: 'Passaporte',
      isActive: activeSection === 'passport',
      onClick: () => onNavigate('passport'),
    },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7E1D8] bg-[#FAF8F5]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-4">
        <a
          href="#topo"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('catalog', 'all');
            window.scrollTo({top: 0, behavior: 'smooth'});
          }}
          className="tactile-btn font-display text-lg sm:text-xl font-semibold tracking-tight text-[#18181B] whitespace-nowrap shrink-0 max-w-[230px] sm:max-w-none truncate"
        >
          Lapidação de Diamantes e Comércio Tanfra
        </a>

        <nav aria-label="Navegação principal" className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#52525B]">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`tactile-btn relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                item.isActive ? 'text-[#6B1D2F]' : 'hover:text-[#18181B]'
              }`}
            >
              {item.label}
              {item.isActive && (
                <motion.span
                  layoutId="header-nav-underline"
                  transition={SPRING_TAB}
                  className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#6B1D2F]"
                />
              )}
            </button>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="tactile-btn inline-flex items-center gap-2 rounded-lg bg-[#6B1D2F] px-4 py-2 text-xs font-medium text-[#FAF8F5] hover:bg-[#541524] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sacola</span>
            <motion.span
              key={cartCount}
              initial={{scale: 0.85, opacity: 0.7}}
              animate={{scale: 1, opacity: 1}}
              transition={{duration: 0.2, ease: [0.23, 1, 0.32, 1]}}
              className="font-mono tabular-nums text-[#E4C988]"
            >
              ({cartCount})
            </motion.span>
          </button>
        </div>
      </div>

      {/* Compact mobile sub-row navigation kept strictly under 15% mobile height */}
      <nav aria-label="Navegação móvel" className="flex lg:hidden items-center justify-between gap-3 overflow-x-auto border-t border-[#E7E1D8] px-4 py-2 text-xs font-medium text-[#52525B]">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`tactile-btn whitespace-nowrap shrink-0 ${
              item.isActive ? 'text-[#6B1D2F] font-semibold' : 'hover:text-[#18181B]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </header>
  );
}
