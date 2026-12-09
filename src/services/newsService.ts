import { getSupabaseClient } from './supabaseClient';

export interface NewsArticle {
  id: string;
  title: string;
  title_ar?: string | null;
  slug: string;
  summary: string | null;
  summary_ar?: string | null;
  content: string | null;
  content_ar?: string | null;
  category: string | null;
  image_url: string | null;
  keywords?: string[] | null;
  is_published: boolean;
  published_at: string | null;
  created_at?: string;
  views_count?: number | null;
  reading_time?: number | null;
  author_name?: string | null;
  author?: string | null;
}

export interface CreateNewsArticleInput {
  title_ar: string;
  summary_ar: string;
  content_ar: string;
  slug: string;
  category: string;
  image_url?: string | null;
  keywords?: string[];
}

function normalizeArticle(row: Record<string, unknown>): NewsArticle {
  const titleAr = typeof row.title_ar === 'string' ? row.title_ar : null;
  const title = typeof row.title === 'string' ? row.title : titleAr ?? '';
  const summaryAr = typeof row.summary_ar === 'string' ? row.summary_ar : null;
  const summary =
    typeof row.summary === 'string' ? row.summary : summaryAr ?? null;
  const contentAr = typeof row.content_ar === 'string' ? row.content_ar : null;
  const content =
    typeof row.content === 'string' ? row.content : contentAr ?? null;

  return {
    ...(row as unknown as NewsArticle),
    title: titleAr || title,
    title_ar: titleAr ?? (title || null),
    summary: summaryAr || summary,
    summary_ar: summaryAr ?? summary,
    content: contentAr || content,
    content_ar: contentAr ?? content,
  };
}

export async function getPublishedArticles(limit = 10): Promise<NewsArticle[]> {
  const client = getSupabaseClient();

  const { data, error } = await client
    .from('news_articles')
    .select('*')
    .eq('is_published', true)
    .order('published_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Supabase getPublishedArticles error:', error);
    throw new Error(`فشل في جلب الأخبار المنشورة: ${error.message}`);
  }

  return (data ?? []).map((row) =>
    normalizeArticle(row as Record<string, unknown>)
  );
}

export async function getArticleBySlug(slug: string): Promise<NewsArticle | null> {
  if (!slug.trim()) {
    throw new Error('معرّف الخبر (slug) مطلوب.');
  }

  const client = getSupabaseClient();

  const { data, error } = await client
    .from('news_articles')
    .select('*')
    .eq('slug', slug)
    .eq('is_published', true)
    .maybeSingle();

  if (error) {
    console.error('Supabase getArticleBySlug error:', error);
    throw new Error(`فشل في جلب تفاصيل الخبر: ${error.message}`);
  }

  return data ? normalizeArticle(data as Record<string, unknown>) : null;
}

export async function createPublishedArticle(
  input: CreateNewsArticleInput
): Promise<NewsArticle> {
  if (!input.title_ar.trim() || !input.content_ar.trim()) {
    throw new Error(
      'فشل الذكاء الاصطناعي في توليد بيانات صالحة (العنوان أو المحتوى فارغ).'
    );
  }

  const client = getSupabaseClient();

  const payload: Record<string, unknown> = {
    title_ar: input.title_ar.trim(),
    summary_ar: input.summary_ar.trim(),
    content_ar: input.content_ar.trim(),
    slug: input.slug.trim(),
    category: input.category.trim() || 'الذكاء الاصطناعي',
    image_url: input.image_url ?? null,
    keywords: input.keywords ?? [],
    is_published: true,
    published_at: new Date().toISOString(),
  };

  const optionalKeys = new Set(['image_url', 'keywords', 'published_at']);

  for (let attempt = 0; attempt < 4; attempt++) {
    const { data, error } = await client
      .from('news_articles')
      .insert([payload])
      .select()
      .single();

    if (!error && data) {
      return normalizeArticle(data as Record<string, unknown>);
    }

    const message = error?.message ?? '';
    const missingColumnMatch =
      message.match(/Could not find the '([^']+)' column/i) ??
      message.match(
        /column "([^"]+)" of relation "news_articles" does not exist/i
      );

    if (
      missingColumnMatch &&
      optionalKeys.has(missingColumnMatch[1]) &&
      missingColumnMatch[1] in payload
    ) {
      delete payload[missingColumnMatch[1]];
      continue;
    }

    console.error('Supabase insert error:', error);
    if (error?.code === '42501') {
      throw new Error(
        'تعذر حفظ الخبر بسبب صلاحيات قاعدة البيانات (RLS). يرجى التحقق من سياسات الإدخال في Supabase.'
      );
    }
    throw new Error(
      'تعذر حفظ الخبر في قاعدة البيانات. يرجى التحقق من مطابقة الأعمدة والصلاحيات.'
    );
  }

  throw new Error('تعذر إدخال الخبر في جدول news_articles.');
}
