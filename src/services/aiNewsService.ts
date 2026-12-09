export interface AIProcessedNews {
  title_ar: string;
  summary_ar: string;
  content_ar: string;
  keywords: string[];
  reading_time: number;
}

export const processNewsWithAI = async (originalText: string, originalTitle: string): Promise<AIProcessedNews> => {
  const response = await fetch('/api/process-news', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ originalText, originalTitle })
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error || 'فشل معالجة الخبر من الخادم');
  }
  return await response.json();
};
