import { getSmartTranslation } from './smartAgent';
import fs from 'fs';

const HISTORY_FILE = './translation-history.json';

// Utility to add a test entry to history
export function addTestHistoryEntry(sourceText: string, userEdit: string, context: string) {
  let history: any[] = [];
  if (fs.existsSync(HISTORY_FILE)) {
    history = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
  }
  history.push({ sourceText, userEdit, context });
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2));
}

// Test cases
export async function runSmartAgentTests() {
  // Add test history entries
  addTestHistoryEntry('The deployment was successful.', 'Yayınlama başarılı oldu.', 'software');
  addTestHistoryEntry('The deployment was successful.', 'Kullanım başarılı oldu.', 'cooking');

  // DeepL outputs (simulate)
  const deeplSoftware = 'Dağıtım başarılı oldu.';
  const deeplCooking = 'Dağıtım başarılı oldu.';

  // Run agent for software context
  const resultSoftware = await getSmartTranslation(deeplSoftware, 'The deployment was successful.', 'software');
  console.log('Software context result:', resultSoftware);

  // Run agent for cooking context
  const resultCooking = await getSmartTranslation(deeplCooking, 'The deployment was successful.', 'cooking');
  console.log('Cooking context result:', resultCooking);
}

// Debug: Print all history entries
export function printAllHistoryEntries() {
  if (fs.existsSync(HISTORY_FILE)) {
    const history = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
    console.log('=== TRANSLATION HISTORY ENTRIES ===');
    history.forEach((entry: any, idx: number) => {
      console.log(`Entry #${idx + 1}:`, entry);
    });
    console.log('=== END OF HISTORY ===');
  } else {
    console.log('No history file found.');
  }
}
