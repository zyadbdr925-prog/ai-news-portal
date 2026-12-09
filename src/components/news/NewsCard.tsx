import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Eye, Newspaper } from 'lucide-react';
import type { NewsArticle } from '../../services/newsService';

export interface NewsCardProps {
  article: NewsArticle;
  className?: string;
}

function formatPublishedDate(dateValue: string | null): string {
  if (!dateValue) {
    return 'حديثاً';
  }

  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) {
    return 'حديثاً';
  }

  return new Intl.DateTimeFormat('ar-SA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsed);
}

function formatViewsCount(views?: number | null): string {
  if (typeof views !== 'number' || Number.isNaN(views)) {
    return '0';
  }
  return new Intl.NumberFormat('ar-SA').format(views);
}

export function NewsCard({ article, className = '' }: NewsCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const hasValidImage = Boolean(article.image_url?.trim()) && !imageFailed;
  const categoryLabel = article.category?.trim() || 'أخبار التقنية';
  const summaryText =
    article.summary?.trim() ||
    'تابع تفاصيل التغطية الصحفية الكاملة والتحليلات المرتبطة بهذا الخبر.';

  return (
    <article
      className={`group bg-[#112240] border border-white/10 hover:border-[#C9A227]/45 rounded-xl overflow-hidden flex flex-col h-full transition-colors duration-200 ${className}`}
    >
      <Link
        to={`/article/${article.slug}`}
        className="text-right flex flex-col h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C9A227]"
      >
        {/* Media Frame */}
        <div className="relative w-full aspect-[16/10] bg-[#0A192F] overflow-hidden shrink-0">
          {hasValidImage ? (
            <>
              <img
                src={article.image_url ?? undefined}
                alt={article.title}
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => setImageFailed(true)}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#112240]/70 via-transparent to-transparent pointer-events-none"
                aria-hidden="true"
              />
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0A192F] via-[#112240] to-[#173058]">
              <Newspaper
                className="w-10 h-10 text-[#C9A227]/45"
                aria-hidden="true"
              />
            </div>
          )}
        </div>

        {/* Content Area */}
        <div className="p-5 sm:p-6 flex flex-col flex-1 gap-3 w-full">
          {/* Category Kicker (Zero-Pill) */}
          <span className="text-xs font-semibold text-[#C9A227] tracking-wide">
            {categoryLabel}
          </span>

          {/* Article Headline */}
          <h3 className="text-lg sm:text-xl font-bold text-white leading-snug line-clamp-2 group-hover:text-[#C9A227] transition-colors duration-200">
            {article.title}
          </h3>

          {/* Summary */}
          <p className="text-sm text-gray-400 leading-relaxed line-clamp-3 flex-1">
            {summaryText}
          </p>

          {/* Metadata Row */}
          <div className="pt-4 mt-auto border-t border-white/10 flex items-center justify-between gap-4 text-xs text-gray-400 tabular-nums w-full">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 text-[#C9A227]" aria-hidden="true" />
              <span>{formatPublishedDate(article.published_at)}</span>
            </span>

            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <Eye className="w-3.5 h-3.5 text-gray-400" aria-hidden="true" />
              <span>{formatViewsCount(article.views_count)}</span>
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
