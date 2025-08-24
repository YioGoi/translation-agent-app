import { contextBridge, ipcRenderer } from 'electron';
// import removed

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Ollama API
  // Translation API
  translateText: (request: { text: string; fromLanguage: string; toLanguage: string }) => ipcRenderer.invoke('translateText', request),
  
  // 🧠 Translation Memory API
  recordAcceptedTranslation: (data: {
    originalText: string;
    translatedText: string;
    fromLanguage: string;
    toLanguage: string;
    context?: string;
  }) => ipcRenderer.invoke('memory:recordAccepted', data),
  
  recordEditedTranslation: (data: {
    originalText: string;
    aiTranslation: string;
    userPreferredText: string;
    fromLanguage: string;
    toLanguage: string;
    context?: string;
  }) => ipcRenderer.invoke('memory:recordEdited', data),
  
  getMemoryStats: () => ipcRenderer.invoke('memory:getStats'),
  getTranslationMemoryStats: () => ipcRenderer.invoke('memory:getStats'),
  
  // 🧪 TEST & DEBUG FUNCTIONS FOR WEIGHT SYSTEM
  debugWeightSystem: (text: string) => ipcRenderer.invoke('memory:debugWeightSystem', text),
  clearTestData: () => ipcRenderer.invoke('memory:clearTestData'),
  getDetailedMemoryStats: () => ipcRenderer.invoke('memory:getDetailedStats'),
  // Print all translation memory entries to main process console
  translationMemoryPrintAllEntries: () => ipcRenderer.invoke('translationMemory:printAllEntries'),
  
  // Clipboard
  copyToClipboard: (text: string) => ipcRenderer.send('clipboard-copy', text),
  onDoubleCopy: (callback: (text: string) => void) => {
  ipcRenderer.on('double-copy-detected', (_: any, text: string) => callback(text));
  },
});
