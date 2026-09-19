// src/lib/translate.ts
export async function translateText(text: string, targetLang: string): Promise<string> {
  if (!text || text.trim().length === 0) return '';

  try {
    const response = await fetch('/api/translate-text', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text, targetLang }),
    });

    // Jika response tidak OK, ambil error message
    if (!response.ok) {
      let errorMessage = 'Gagal menerjemahkan';
      try {
        const errorData = await response.json();
        if (errorData.error) {
          errorMessage = errorData.error;
        }
      } catch {
        // Jika response bukan JSON
        errorMessage = await response.text();
      }
      throw new Error(errorMessage);
    }

    const data = await response.json();
    if (!data.translatedText) {
      throw new Error('Hasil terjemahan kosong');
    }
    return data.translatedText;
  } catch (error) {
    console.error('Error translate:', error);
    throw error;
  }
}