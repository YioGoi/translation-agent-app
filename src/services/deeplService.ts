
// Use dynamic import for node-fetch to support CommonJS/Electron
let fetch: any;

async function getFetch() {
  if (!fetch) {
    fetch = (await import('node-fetch')).default;
  }
  return fetch;
}

export interface TranslationRequest {
  text: string;
  fromLanguage: string;
  toLanguage: string;
}

export interface TranslationResponse {
  translatedText: string;
  success: boolean;
  error?: string;
}

// Load DeepL API key from environment variable for security
const DEEPL_API_KEY = process.env.DEEPL_API_KEY || '';
const DEEPL_API_URL = 'https://api-free.deepl.com/v2/translate';

export async function translateWithDeepL(request: TranslationRequest): Promise<TranslationResponse> {
  try {
    // Map language names to DeepL codes
    const langMap: Record<string, string> = {
      English: 'EN',
      Turkish: 'TR',
      Spanish: 'ES',
      French: 'FR',
      German: 'DE',
      Italian: 'IT',
      Portuguese: 'PT',
      Russian: 'RU',
      Chinese: 'ZH',
      Japanese: 'JA',
      Korean: 'KO',
      Arabic: 'AR'
    };
    const sourceLang = langMap[request.fromLanguage] || request.fromLanguage.slice(0,2).toUpperCase();
    const targetLang = langMap[request.toLanguage] || request.toLanguage.slice(0,2).toUpperCase();

    const params = new URLSearchParams();
    if (!DEEPL_API_KEY) {
      throw new Error('DeepL API key is missing. Please set DEEPL_API_KEY in your environment variables.');
    }
    params.append('auth_key', DEEPL_API_KEY);
    params.append('text', request.text);
    params.append('source_lang', sourceLang);
    params.append('target_lang', targetLang);

    const fetchFn = await getFetch();
    const response = await fetchFn(DEEPL_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json() as { translations?: { text: string }[] };
    const translatedText = data.translations && data.translations[0] ? data.translations[0].text : '';

    return {
      translatedText,
      success: true,
    };
  } catch (error) {
    console.error('DeepL translation failed:', error);
    return {
      translatedText: '',
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
