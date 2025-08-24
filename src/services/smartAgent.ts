import fetch from 'node-fetch';
import fs from 'fs';

const OLLAMA_URL = process.env.OLLAMA_URL;
const HISTORY_FILE = './translation-history.json';

export async function getSmartTranslation(deeplText: string, sourceText: string, context: string): Promise<string> {
    // Load user history
    type HistoryEntry = { sourceText: string; userEdit: string; context: string };
    let history: HistoryEntry[] = [];
    if (fs.existsSync(HISTORY_FILE)) {
        history = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8')) as HistoryEntry[];
    }
    const relevantHistory: HistoryEntry[] = history.filter((h: HistoryEntry) => h.sourceText === sourceText && h.context === context);

    // Build prompt for Phi-3
    const prompt = `
  You are a translation assistant.
  Here is the DeepL translation: "${deeplText}"
  Here is the user's preferred translation history for similar phrases: [${relevantHistory.map((h: HistoryEntry) => `"${h.userEdit}"`).join(', ')}]
  Context: "${context}"
  Compare the DeepL translation with the user's history.
  Choose the best translation for this context and return it directly as the final output. Do not suggest, just output the best translation.
  `;

    if (!OLLAMA_URL) {
        return "<OLLAMA_URL>";
    }

    // Call Phi-3 Mini via Ollama
    const response = await fetch(OLLAMA_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: 'phi3:3.8b',
            prompt,
            stream: false
        })
    });
    const data = await response.json() as { response: string };
    // Type guard for response
    if (typeof data === 'object' && data && 'response' in data && typeof (data as any).response === 'string') {
        return (data as any).response.trim();
    }
    throw new Error('Invalid response from Phi-3 agent');
}
