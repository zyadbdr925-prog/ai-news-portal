export const processNewsWithAI = async (originalText: string, originalTitle: string): Promise<AIProcessedNews> => {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) throw new Error("مفتاح Gemini API غير موجود في إعدادات البيئة.");

  // الرابط بدون ?key=
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent`;

  const prompt = `... (نفس البرومبت الذي لديك) ...`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey // إرسال المفتاح في الترويسة
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }],
        generationConfig: {
          responseMimeType: "application/json"
        }
      })
    });

    // ... باقي الكود لمعالجة الرد ...
