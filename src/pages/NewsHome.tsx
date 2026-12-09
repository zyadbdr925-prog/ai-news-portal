import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  Newspaper,
  X,
} from 'lucide-react';
import { NewsCard } from '../components/news/NewsCard';
import { processNewsWithAI } from '../services/aiNewsService';
import {
  createPublishedArticle,
  getPublishedArticles,
  type NewsArticle,
} from '../services/newsService';
import { isSupabaseConfigured } from '../services/supabaseClient';

interface LayoutOutletContext {
  activeCategory?: string;
}

interface RssFeedItem {
  title?: string;
  description?: string;
  content?: string;
  thumbnail?: string | null;
  enclosure?: {
    link?: string;
  };
}

interface RssFeedResponse {
  status?: string;
  error?: string;
  items?: RssFeedItem[];
}

const RSS_FEED_URLS = [
  'https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Faitnews.com%2Ffeed%2F',
  'https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Ffeeds.bbci.co.uk%2Farabic%2Frss.xml',
  'https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Fwww.aljazeera.net%2Frss%2Fall',
];

const FALLBACK_NEWS_ITEM = {
  title:
    'تحولات متسارعة في البنية التحتية للذكاء الاصطناعي والحوسبة السحابية في العالم العربي',
  text: 'تشهد المنطقة العربية موجة استثمارات استراتيجية غير مسبوقة في قطاع مراكز البيانات فائقة القدرة وتطوير البنية التحتية للحوسبة السحابية، بالتوازي مع إطلاق مبادرات وطنية متقدمة لتدريب نماذج لغوية كبيرة متخصصة في اللغة العربية. وتؤكد تقارير قطاع التقنية أن الشراكات الجديدة بين شركات أشباه الموصلات العالمية والمؤسسات البحثية الإقليمية تسهم في تسريع تبني حلول الذكاء الاصطناعي التوليدي في قطاعات الطاقة والرعاية الصحية والخدمات المالية، مع تركيز متزايد على حوكمة البيانات والأمن السيبراني وبناء الكفاءات الهندسية المحلية القادرة على قيادة اقتصاد المعرفة خلال السنوات المقبلة.',
  image_url: null as string | null,
};

const CATEGORY_MATCHERS: Record<string, string[]> = {
  ai: ['الذكاء الاصطناعي', 'ذكاء اصطناعي', 'ai'],
  tech: ['التقنية', 'تقنية', 'تكنولوجيا', 'tech'],
  business: ['الأعمال', 'اقتصاد', 'أعمال', 'business'],
  analysis: ['تحليلات', 'تحليل', 'رأي', 'analysis'],
};

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildUniqueSlug(title: string): string {
  const asciiPart = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return asciiPart ? `${asciiPart}-${uniqueSuffix}` : `news-${uniqueSuffix}`;
}

function formatHeroDate(dateValue: string | null): string {
  if (!dateValue) {
    return 'حديثاً';
  }
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) {
    return 'حديثاً';
  }
  return new Intl.DateTimeFormat('ar-SA', {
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

export function NewsHome() {
  const outletContext = useOutletContext<LayoutOutletContext | null>();
  const activeCategory = outletContext?.activeCategory ?? 'all';

  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [heroImageFailed, setHeroImageFailed] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [actionAlert, setActionAlert] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  const fetchArticles = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await getPublishedArticles(16);
      setArticles(data);
    } catch (err: unknown) {
      console.error('Error fetching articles:', err);
      setError(
        err instanceof Error
          ? err.message
          : 'تعذر تحميل الأخبار من قاعدة البيانات.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchArticles();
  }, [fetchArticles]);

  const handleGenerateAINews = async () => {
    if (isGenerating) {
      return;
    }

    setActionAlert(null);
    setIsGenerating(true);

    try {
      let originalTitle = FALLBACK_NEWS_ITEM.title;
      let originalText = FALLBACK_NEWS_ITEM.text;
      let imageUrl: string | null = FALLBACK_NEWS_ITEM.image_url;

      for (const feedUrl of RSS_FEED_URLS) {
        try {
          const rssResponse = await fetch(feedUrl);
          if (!rssResponse.ok) {
            continue;
          }

          const rssData = (await rssResponse.json()) as RssFeedResponse;
          if (rssData.status && rssData.status !== 'ok') {
            continue;
          }

          const firstItem = rssData.items?.[0];
          const candidateTitle = firstItem?.title
            ? stripHtmlTags(firstItem.title)
            : '';
          const candidateBody = stripHtmlTags(
            firstItem?.content || firstItem?.description || ''
          );

          if (candidateTitle && candidateBody) {
            originalTitle = candidateTitle;
            originalText = candidateBody;
            imageUrl =
              firstItem?.thumbnail?.trim() ||
              firstItem?.enclosure?.link?.trim() ||
              null;
            break;
          }
        } catch (rssError) {
          console.warn('RSS feed fetch attempt failed:', feedUrl, rssError);
        }
      }

      const aiData = await processNewsWithAI(originalText, originalTitle);

      if (!aiData || !aiData.title_ar || !aiData.content_ar) {
        throw new Error(
          'فشل الذكاء الاصطناعي في توليد بيانات صالحة (العنوان أو المحتوى فارغ).'
        );
      }

      try {
        await createPublishedArticle({
          title_ar: aiData.title_ar,
          summary_ar: aiData.summary_ar,
          content_ar: aiData.content_ar,
          slug: buildUniqueSlug(aiData.title_ar),
          category: aiData.category || 'الذكاء الاصطناعي',
          image_url: imageUrl,
          keywords: aiData.keywords,
        });
      } catch (insertError) {
        console.error('Failed to insert generated article into Supabase:', insertError);
        throw new Error(
          insertError instanceof Error
            ? insertError.message
            : 'تعذر حفظ الخبر في قاعدة البيانات.'
        );
      }

      await fetchArticles();

      setActionAlert({
        type: 'success',
        message: `تمت صياغة ونشر الخبر بنجاح: "${aiData.title_ar}"`,
      });
    } catch (err: unknown) {
      console.error('AI news generation error:', err);
      setActionAlert({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'حدث خطأ غير متوقع أثناء توليد الخبر ونشره.',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const filteredArticles = useMemo(() => {
    if (activeCategory === 'all') {
      return articles;
    }
    const keywords = CATEGORY_MATCHERS[activeCategory] ?? [];
    return articles.filter((item) => {
      const cat = (item.category ?? '').toLowerCase();
      return keywords.some((kw) => cat.includes(kw.toLowerCase()));
    });
  }, [articles, activeCategory]);

  useEffect(() => {
    setHeroImageFailed(false);
  }, [filteredArticles]);

  const topActionBar = (
    <section
      aria-label="أداة توليد الأخبار بالذكاء الاصطناعي"
      className="flex flex-col gap-4 pb-6 border-b border-white/10"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base sm:text-lg font-bold text-white">
            غرفة الأخبار الآلية
          </h2>
          <p className="text-xs sm:text-sm text-gray-400">
            جلب أحدث خبر من مصادر الأخبار وإعادة صياغته ونشره مباشرة عبر محرك الذكاء الاصطناعي.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerateAINews()}
          disabled={isGenerating}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C9A227] hover:bg-[#d8b43c] disabled:opacity-70 disabled:cursor-not-allowed text-[#0A192F] text-sm font-bold transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A192F]"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>جاري التوليد...</span>
            </>
          ) : (
            <span>توليد خبر جديد بالذكاء الاصطناعي ✨</span>
          )}
        </button>
      </div>

      {actionAlert && (
        <div
          role="alert"
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            actionAlert.type === 'error'
              ? 'bg-red-950/50 border-red-400/40 text-red-200'
              : 'bg-[#112240] border-[#C9A227]/50 text-white'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {actionAlert.type === 'error' ? (
              <AlertCircle
                className="w-4 h-4 text-red-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <span>{actionAlert.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionAlert(null)}
            aria-label="إغلاق التنبيه"
            className="text-gray-400 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
        {topActionBar}
        <div className="py-16 flex flex-col items-center justify-center gap-4">
          <Loader2
            className="w-9 h-9 text-[#C9A227] animate-spin"
            aria-hidden="true"
          />
          <p className="text-sm text-gray-400">جاري تحميل آخر الأخبار...</p>
        </div>
      </div>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
        {topActionBar}
        <div className="rounded-2xl bg-[#112240] border border-white/10 p-8 sm:p-10 text-center max-w-2xl mx-auto">
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white mb-3">
            بانتظار إعداد الاتصال بقاعدة البيانات
          </h1>
          <p className="text-sm sm:text-base text-gray-400 leading-relaxed">
            يرجى ضبط متغيرات البيئة{' '}
            <span className="text-[#C9A227]">VITE_SUPABASE_URL</span> و{' '}
            <span className="text-[#C9A227]">VITE_SUPABASE_ANON_KEY</span> لعرض
            الأخبار المنشورة في الصفحة الرئيسية.
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
        {topActionBar}
        <div className="rounded-2xl bg-[#112240] border border-red-400/30 p-8 text-center max-w-2xl mx-auto">
          <p className="text-base text-red-200">{error}</p>
        </div>
      </div>
    );
  }

  if (filteredArticles.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
        {topActionBar}
        <div className="rounded-2xl bg-[#112240] border border-white/10 p-8 sm:p-10 text-center max-w-2xl mx-auto">
          <p className="text-base text-gray-400">
            {activeCategory === 'all'
              ? 'لا توجد أخبار منشورة حالياً.'
              : 'لا توجد أخبار متاحة ضمن هذا التصنيف حالياً.'}
          </p>
        </div>
      </div>
    );
  }

  const [heroArticle, ...gridArticles] = filteredArticles;
  const heroHasImage =
    Boolean(heroArticle.image_url?.trim()) && !heroImageFailed;
  const heroAuthor =
    heroArticle.author_name?.trim() ||
    heroArticle.author?.trim() ||
    'هيئة التحرير';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
      {topActionBar}

      {/* Hero Featured Article */}
      <section aria-label="الخبر الرئيسي المميز">
        <Link
          to={`/article/${heroArticle.slug}`}
          className="group block bg-[#112240] border border-white/10 hover:border-[#C9A227]/50 rounded-2xl overflow-hidden transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* Hero Image */}
            <div className="lg:col-span-7 relative min-h-[240px] sm:min-h-[340px] lg:min-h-[420px] bg-[#0A192F] overflow-hidden">
              {heroHasImage ? (
                <>
                  <img
                    src={heroArticle.image_url ?? undefined}
                    alt={heroArticle.title}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImageFailed(true)}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#112240]/75 via-transparent to-transparent pointer-events-none"
                    aria-hidden="true"
                  />
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0A192F] via-[#112240] to-[#173058]">
                  <Newspaper
                    className="w-14 h-14 text-[#C9A227]/45"
                    aria-hidden="true"
                  />
                </div>
              )}
            </div>

            {/* Hero Editorial Content */}
            <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#C9A227]">
                  <span>تغطية خاصة</span>
                  <span aria-hidden="true">·</span>
                  <span>{heroArticle.category?.trim() || 'الذكاء الاصطناعي'}</span>
                </div>

                <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-snug group-hover:text-[#C9A227] transition-colors duration-200">
                  {heroArticle.title}
                </h1>

                {heroArticle.summary && (
                  <p className="text-sm sm:text-base text-gray-400 leading-relaxed line-clamp-4">
                    {heroArticle.summary}
                  </p>
                )}
              </div>

              <div className="pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-xs text-gray-400 tabular-nums">
                  <span>{heroAuthor}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#C9A227]" aria-hidden="true" />
                    <span>{formatHeroDate(heroArticle.published_at)}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-gray-400" aria-hidden="true" />
                    <span>{formatViews(heroArticle.views_count)}</span>
                  </span>
                </div>

                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#C9A227]">
                  <span>اقرأ التفاصيل</span>
                  <ArrowLeft
                    className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </div>
          </div>
        </Link>
      </section>

      {/* Latest News Grid */}
      {gridArticles.length > 0 && (
        <section aria-label="أحدث الأخبار">
          <div className="flex items-baseline justify-between border-b border-white/10 pb-4 mb-6">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-white">
              أحدث <span className="text-[#C9A227]">الأخبار</span>
            </h2>
            <span className="text-xs text-gray-400 tabular-nums">
              {new Intl.NumberFormat('ar-SA').format(gridArticles.length)} خبر
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {gridArticles.map((article) => (
              <NewsCard key={article.id} article={article} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
