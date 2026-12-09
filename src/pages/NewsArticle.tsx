import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Clock, Eye, Loader2, Newspaper, User } from 'lucide-react';
import { getArticleBySlug, type NewsArticle } from '../services/newsService';
import { isSupabaseConfigured } from '../services/supabaseClient';

function formatFullDate(dateValue: string | null): string {
  if (!dateValue) {
    return 'تاريخ غير محدد';
  }
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) {
    return 'تاريخ غير محدد';
  }
  return new Intl.DateTimeFormat('ar-SA', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(parsed);
}

function formatViews(views?: number | null): string {
  if (typeof views !== 'number' || Number.isNaN(views)) {
    return '0';
  }
  return new Intl.NumberFormat('ar-SA').format(views);
}

export function NewsArticle() {
  const { slug } = useParams<{ slug: string }>();

  const [article, setArticle] = useState<NewsArticle | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    setImageFailed(false);

    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    if (!slug) {
      setLoading(false);
      setError('رابط المقال غير صالح.');
      return;
    }

    let isMounted = true;
    setLoading(true);
    setError(null);

    getArticleBySlug(slug)
      .then((data) => {
        if (isMounted) {
          setArticle(data);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'تعذر تحميل تفاصيل الخبر من قاعدة البيانات.'
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-24 flex flex-col items-center justify-center gap-4">
        <Loader2
          className="w-9 h-9 text-[#C9A227] animate-spin"
          aria-hidden="true"
        />
        <p className="text-sm text-gray-400">جاري تحميل تفاصيل الخبر...</p>
      </div>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="rounded-2xl bg-[#112240] border border-white/10 p-8 text-center">
          <p className="text-base text-gray-400">
            يرجى إعداد متغيرات البيئة لـ Supabase لعرض تفاصيل الخبر.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#C9A227] hover:underline"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>العودة إلى الرئيسية</span>
          </Link>
        </div>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="rounded-2xl bg-[#112240] border border-white/10 p-8 sm:p-10 text-center space-y-4">
          <h1 className="font-serif text-2xl font-bold text-white">
            {error ? 'حدث خطأ أثناء تحميل الخبر' : 'المقال غير موجود'}
          </h1>
          <p className="text-sm text-gray-400">
            {error ?? 'تعذر العثور على الخبر المطلوب أو أنه لم يعد متاحاً.'}
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C9A227] text-[#0A192F] text-sm font-bold hover:bg-[#d8b43c] transition-colors duration-200"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>العودة إلى الأخبار</span>
          </Link>
        </div>
      </div>
    );
  }

  const authorName =
    article.author_name?.trim() ||
    article.author?.trim() ||
    'هيئة تحرير مرصد الذكاء';
  const rawBody = article.content_ar?.trim() || article.content?.trim() || '';
  const paragraphs = rawBody
    ? rawBody
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];
  const hasValidImage = Boolean(article.image_url?.trim()) && !imageFailed;

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Breadcrumb Back Navigation */}
      <div className="mb-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-[#C9A227] transition-colors duration-200"
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          <span>العودة إلى الرئيسية</span>
        </Link>
      </div>

      {/* Article Header */}
      <header className="space-y-5 mb-8">
        <div className="text-xs sm:text-sm font-semibold text-[#C9A227]">
          {article.category?.trim() || 'أخبار التقنية'}
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight">
          {article.title}
        </h1>

        <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-gray-400 tabular-nums">
          <span className="inline-flex items-center gap-2 text-white font-medium">
            <User className="w-4 h-4 text-[#C9A227]" aria-hidden="true" />
            <span>{authorName}</span>
          </span>

          <span aria-hidden="true">·</span>

          <span className="inline-flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#C9A227]" aria-hidden="true" />
            <time dateTime={article.published_at ?? undefined}>
              {formatFullDate(article.published_at)}
            </time>
          </span>

          <span aria-hidden="true">·</span>

          <span className="inline-flex items-center gap-2">
            <Eye className="w-4 h-4 text-gray-400" aria-hidden="true" />
            <span>{formatViews(article.views_count)} مشاهدة</span>
          </span>
        </div>
      </header>

      {/* Cover Image */}
      <figure className="mb-10">
        <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden bg-[#112240] border border-white/10">
          {hasValidImage ? (
            <img
              src={article.image_url ?? undefined}
              alt={article.title}
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0A192F] via-[#112240] to-[#173058]">
              <Newspaper
                className="w-14 h-14 text-[#C9A227]/45"
                aria-hidden="true"
              />
            </div>
          )}
        </div>
      </figure>

      {/* Lead Summary */}
      {article.summary && (
        <div className="mb-8 rounded-xl bg-[#112240] border border-white/10 p-5 sm:p-6">
          <p className="text-base sm:text-lg text-gray-200 leading-relaxed font-medium">
            {article.summary}
          </p>
        </div>
      )}

      {/* Article Body */}
      <div className="max-w-3xl space-y-6 text-base sm:text-lg text-gray-200 leading-[1.9]">
        {paragraphs.length > 0 ? (
          paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))
        ) : (
          <p className="text-gray-400">لا يتوفر محتوى نصي إضافي لهذا الخبر.</p>
        )}
      </div>

      {/* Keywords */}
      {article.keywords && article.keywords.length > 0 && (
        <div className="mt-12 pt-6 border-t border-white/10 flex flex-wrap items-center gap-3 text-xs sm:text-sm text-gray-400">
          <span className="font-semibold text-[#C9A227]">الكلمات المفتاحية:</span>
          {article.keywords.map((keyword, idx) => (
            <span key={keyword} className="inline-flex items-center gap-3">
              <span className="text-gray-300">{keyword}</span>
              {idx < (article.keywords?.length ?? 0) - 1 && (
                <span aria-hidden="true">·</span>
              )}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
