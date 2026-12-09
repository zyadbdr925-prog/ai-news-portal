import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

export interface NewsCategoryLink {
  id: string;
  label: string;
}

export interface NewsHeaderProps {
  activeCategory?: string;
  onCategorySelect?: (categoryId: string) => void;
  onPrimaryAction?: () => void;
}

const DEFAULT_CATEGORIES: NewsCategoryLink[] = [
  { id: 'all', label: 'الرئيسية' },
  { id: 'ai', label: 'الذكاء الاصطناعي' },
  { id: 'tech', label: 'التقنية' },
  { id: 'business', label: 'الأعمال' },
  { id: 'analysis', label: 'تحليلات' },
];

export function NewsHeader({
  activeCategory = 'all',
  onCategorySelect,
  onPrimaryAction,
}: NewsHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleCategoryClick = (categoryId: string) => {
    onCategorySelect?.(categoryId);
    setMobileMenuOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0A192F]/95 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 sm:h-18 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <Link
            to="/"
            onClick={() => {
              onCategorySelect?.('all');
              setMobileMenuOpen(false);
            }}
            className="font-serif text-xl sm:text-2xl font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] rounded-sm"
          >
            <span className="text-white">مرصد </span>
            <span className="text-[#C9A227]">الذكاء الإخباري</span>
          </Link>

          {/* Zone 2: Navigation Links */}
          <nav
            aria-label="التصنيفات الرئيسية"
            className="hidden md:flex items-center gap-6 lg:gap-8"
          >
            {DEFAULT_CATEGORIES.map((item) => {
              const isActive = activeCategory === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleCategoryClick(item.id)}
                  className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] rounded-sm ${
                    isActive
                      ? 'text-[#C9A227]'
                      : 'text-gray-300 hover:text-white'
                  }`}
                >
                  {item.label}
                  <span
                    className={`absolute inset-x-0 -bottom-0.5 h-0.5 bg-[#C9A227] transition-transform duration-200 origin-center ${
                      isActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action & Mobile Drawer Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onPrimaryAction}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-bold text-[#0A192F] bg-[#C9A227] hover:bg-[#d8b43c] rounded-lg transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A192F]"
            >
              النشرة اليومية
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-gray-300 hover:text-white hover:bg-[#112240] transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227]"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#112240]">
          <nav
            aria-label="قائمة الجوال"
            className="max-w-7xl mx-auto px-4 py-4 flex flex-col gap-1"
          >
            {DEFAULT_CATEGORIES.map((item) => {
              const isActive = activeCategory === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleCategoryClick(item.id)}
                  className={`text-right px-3 py-3 rounded-lg text-sm font-medium transition-colors duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-[#0A192F] text-[#C9A227]'
                      : 'text-gray-300 hover:text-white hover:bg-[#0A192F]/60'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onPrimaryAction?.();
              }}
              className="mt-2 sm:hidden w-full py-3 px-4 text-sm font-bold text-[#0A192F] bg-[#C9A227] hover:bg-[#d8b43c] rounded-lg transition-colors duration-200 cursor-pointer"
            >
              النشرة اليومية
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
