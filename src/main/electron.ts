import { app, BrowserWindow, ipcMain, Menu, globalShortcut, clipboard } from 'electron';
import * as path from 'path';
import * as http from 'http';
import { GlobalKeyboardListener } from 'node-global-key-listener';
import { TranslationMemory } from '../services/translationMemory';

// Load environment variables from .env file
require('dotenv').config();

interface TranslationRequest {
  text: string;
  fromLanguage: string;
  toLanguage: string;
}

interface TranslationResponse {
  translatedText: string;
  success: boolean;
  error?: string;
  fromLanguage?: string;
  toLanguage?: string;
  originalText?: string;
}

function makeHttpRequest(url: string, options: any = {}): Promise<any> {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const requestOptions = {
      hostname: urlObj.hostname,
      port: urlObj.port || 80,
      path: urlObj.pathname,
      method: options.method || 'GET',
      headers: options.headers || {},
    };

    const req = http.request(requestOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        resolve({
          ok: res.statusCode! >= 200 && res.statusCode! < 300,
          status: res.statusCode,
          json: () => JSON.parse(data),
          body: {
            getReader: () => {
              let index = 0;
              const lines = data.split('\n');
              return {
                read: async () => {
                  if (index >= lines.length) {
                    return { done: true, value: undefined };
                  }
                  const line = lines[index++];
                  return { done: false, value: new TextEncoder().encode(line + '\n') };
                }
              };
            }
          }
        });
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

class OllamaService {
  private baseUrl: string = 'http://localhost:11434';
  private model: string = 'qwen2.5:7b'; // Always use qwen2.5:7b
  private isWarmedUp: boolean = false;

  async warmupModel() {
    if (this.isWarmedUp) return;
    
    console.log('🔥 Warming up model for faster translations...');
    const warmupStart = Date.now();
    
    try {
      await this.translate({
        text: "Hi",
        fromLanguage: "English", 
        toLanguage: "Turkish"
      });
      
      this.isWarmedUp = true;
      console.log(`✅ Model warmed up in ${Date.now() - warmupStart}ms`);
    } catch (error) {
      console.log('⚠️ Model warmup failed:', error);
    }
  }

  // Model selection is disabled; always use qwen2.5:7b
  setModel(modelName: string) {
    this.model = 'qwen2.5:7b';
    this.isWarmedUp = false;
    console.log(`🔄 Model forced to: qwen2.5:7b`);
  }

  async checkConnection(): Promise<boolean> {
    try {
      const urls = [
        'http://127.0.0.1:11434',
        'http://localhost:11434'
      ];
      
      for (const url of urls) {
        try {
          const response = await makeHttpRequest(`${url}/api/tags`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
          });
          if (response.ok) {
            this.baseUrl = url;
            console.log(`Ollama connected at: ${url}`);
            return true;
          }
        } catch (error) {
          console.log(`Failed to connect to ${url}`);
        }
      }
      return false;
    } catch (error) {
      console.error('Ollama connection failed:', error);
      return false;
    }
  }

  async getAvailableModels(): Promise<string[]> {
    try {
      const response = await makeHttpRequest(`${this.baseUrl}/api/tags`);
      if (response.ok) {
        const data = response.json();
        return data.models?.map((model: any) => model.name) || [];
      }
      return [];
    } catch (error) {
      console.error('Failed to get models:', error);
      return [];
    }
  }

  async translate(request: TranslationRequest): Promise<TranslationResponse> {
    const startTime = Date.now();
    console.log(`🚀 SMART translation: ${request.fromLanguage} → ${request.toLanguage}`);
    console.log(`📝 Input: "${request.text.substring(0, 50)}..."`);
    console.log(`🔍 Model: ${this.model}, Base URL: ${this.baseUrl}`);
    try {
      // 🧠 ENABLE MEMORY SYSTEM: Use enhanced prompt with glossary, segments, and user preferences
      const enhancedPrompt = translationMemory.enhancePrompt(
        request.text,
        request.fromLanguage,
        request.toLanguage
      );
      console.log(`🧠 Using enhanced prompt with memory system`);
      console.log(`🧠 Prompt: ${enhancedPrompt.substring(0, 200)}...`);
      // 🤖 Get AI translation with enhanced prompt
      const requestStartTime = Date.now();
      const response = await makeHttpRequest(`${this.baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          prompt: enhancedPrompt,
          stream: false,
          options: {
            temperature: 0.1,
            top_p: 0.2,
            top_k: 5,
            num_ctx: 1024,
            num_predict: 150,
            repeat_penalty: 1.15,
            stop: ["---", "COMPLETE TRANSLATION", "MANDATORY TRANSLATION RULES", "PREFERRED WORD MAPPINGS", "CRITICAL TRANSLATION INSTRUCTIONS"]
          }
        }),
      });
      console.log(`⏱️ AI request took: ${Date.now() - requestStartTime}ms`);
      console.log(`🔍 Response status: ${response.status}, ok: ${response.ok}`);
      if (!response.ok) {
        console.error('❌ HTTP error during translation:', response.status);
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      console.log('🔍 Raw response:', JSON.stringify(data).substring(0, 500));
      let translatedText = data.response?.trim() || '';
      // Clean up response - remove common AI response patterns
      translatedText = translatedText.replace(/^(Translation:|Answer:|Result:)\s*/i, '');
      translatedText = translatedText.replace(/^Here is the translation.*?:\s*/i, '');
      translatedText = translatedText.replace(/^The translation.*?is:\s*/i, '');
      translatedText = translatedText.replace(/^Translated text:\s*/i, '');
      translatedText = translatedText.replace(/^Translation from.*?:\s*/i, '');
      // Do NOT add any notes, explanations, or mapping info to the output
      translatedText = translatedText.trim();
      // Remove surrounding quotes if present
      if ((translatedText.startsWith('"') && translatedText.endsWith('"')) ||
          (translatedText.startsWith("'") && translatedText.endsWith("'"))) {
        translatedText = translatedText.slice(1, -1);
      }
      const totalTime = Date.now() - startTime;
      console.log(`✅ SMART translation completed in ${totalTime}ms`);
      console.log(`📝 AI Output: "${translatedText.substring(0, 50)}..."`);
      return {
        success: true,
        translatedText,
        fromLanguage: request.fromLanguage,
        toLanguage: request.toLanguage,
        originalText: request.text,
      };
    } catch (error) {
      console.error('❌ Translation failed:', error);
      return {
        success: false,
        translatedText: '',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }
}

const ollamaService = new OllamaService();
const translationMemory = new TranslationMemory();

// 🧠 IPC: Print all translation memory entries for debugging
ipcMain.handle('translationMemory:printAllEntries', async () => {
  translationMemory.printAllEntries();
  return { status: 'ok' };
});

async function initializeServices() {
  // Ollama connection and model warmup removed; only DeepL is used for translation
  console.log('🌐 Ollama connection check skipped. DeepL API will be used for translation.');
}

let mainWindow: BrowserWindow | null;

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

    mainWindow.loadFile(path.join(__dirname, '../../public/index.html'));

    if (process.env.NODE_ENV === 'development' || process.argv.includes('--dev')) {
        mainWindow.webContents.openDevTools();
    }

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
};

app.on('ready', () => {
    createWindow();
    initializeServices();
    
    const template: any = [
        {
            label: 'View',
            submenu: [
                {
                    label: 'Reload',
                    accelerator: 'CmdOrCtrl+R',
                    click: () => {
                        if (mainWindow) mainWindow.webContents.reload();
                    }
                },
                {
                    label: 'Force Reload',
                    accelerator: 'CmdOrCtrl+Shift+R',
                    click: () => {
                        if (mainWindow) mainWindow.webContents.reloadIgnoringCache();
                    }
                },
                {
                    label: 'Toggle Developer Tools',
                    accelerator: 'F12',
                    click: () => {
                        if (mainWindow) mainWindow.webContents.toggleDevTools();
                    }
                }
            ]
        }
    ];
    
    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);

    const keyListener = new GlobalKeyboardListener();
    let ctrlCTimes: number[] = [];
    let isCtrlPressed = false;
    
    console.log('🎯 Starting keyboard monitoring...');
    
  keyListener.addListener((e: any, down: any) => {
        if (e.name === 'LEFT CTRL' || e.name === 'RIGHT CTRL') {
            isCtrlPressed = (e.state === 'DOWN');
        }
        
        if (e.name === 'C' && e.state === 'DOWN' && isCtrlPressed) {
            const currentTime = Date.now();
            console.log(`🔍 Ctrl+C detected at: ${currentTime}`);
            
            ctrlCTimes.push(currentTime);
            ctrlCTimes = ctrlCTimes.filter(time => currentTime - time <= 2000);
            
            if (ctrlCTimes.length >= 2) {
                const [firstPress, secondPress] = ctrlCTimes.slice(-2);
                const timeDiff = secondPress - firstPress;
                
                if (timeDiff >= 150 && timeDiff <= 1000) {
                    console.log(`🎯 DOUBLE CTRL+C DETECTED! Time: ${timeDiff}ms`);
                    ctrlCTimes = [];
                    
                    setTimeout(() => {
                        const currentClipboard = clipboard.readText();
                        if (currentClipboard && currentClipboard.length > 0) {
                            console.log(`📋 Translating: "${currentClipboard.substring(0, 50)}..."`);
                            handleDoubleCopy(currentClipboard);
                        } else {
                            console.log('❌ No clipboard content to translate');
                        }
                    }, 150);
                }
            }
        }
    });
    
    console.log('✅ DOUBLE CTRL+C DETECTION ACTIVE!');
    console.log('🎯 Copy any text twice quickly (Ctrl+C, Ctrl+C) to translate!');
});

function handleDoubleCopy(text: string) {
    console.log('Double copy detected - text length:', text.length);
    
    if (mainWindow) {
        console.log('Bringing window to front...');
        
        if (mainWindow.isMinimized()) {
            mainWindow.restore();
        }
        
        mainWindow.show();
        mainWindow.focus();
        
        mainWindow.setAlwaysOnTop(true);
        
        setTimeout(() => {
            if (mainWindow) {
                mainWindow.setAlwaysOnTop(false);
            }
        }, 500);
        
        console.log('Window focus commands executed');
        mainWindow.webContents.send('double-copy-detected', text);
    } else {
        console.log('No main window available');
    }
}

app.on('window-all-closed', () => {
    globalShortcut.unregisterAll();
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

ipcMain.handle('ollama:checkConnection', async () => {
  return await ollamaService.checkConnection();
});

ipcMain.handle('ollama:getModels', async () => {
  // Model selection is disabled; always return only qwen2.5:7b
  return ['qwen2.5:7b'];
});

ipcMain.handle('translateText', async (_: any, request: TranslationRequest) => {
  console.log('📥 IPC translateText called with:', request);
  // Use DeepL API for translation
  const { translateWithDeepL } = require('../services/deeplService');
  const result = await translateWithDeepL(request);
  console.log('📤 IPC DeepL translate result:', result);
  return result;
});

ipcMain.handle('ollama:setModel', async (_, modelName: string) => {
  // Model selection is disabled; always use qwen2.5:7b
  ollamaService.setModel('qwen2.5:7b');
  return true;
});

// 🧠 LEARNING SYSTEM: Track user feedback
ipcMain.handle('memory:recordAccepted', async (_: any, data: {
  originalText: string;
  translatedText: string;
  fromLanguage: string;
  toLanguage: string;
  context?: string;
}) => {
  translationMemory.recordAcceptedTranslation(
    data.originalText,
    data.translatedText,
    data.fromLanguage,
    data.toLanguage,
    data.context || ''
  );
  console.log(`🎯 User accepted translation - learning from it!`);
  return true;
});

ipcMain.handle('memory:recordEdited', async (_: any, data: {
  originalText: string;
  aiTranslation: string;
  userPreferredText: string;
  fromLanguage: string;
  toLanguage: string;
  context?: string;
}) => {
  translationMemory.recordEditedTranslation(
    data.originalText,
    data.aiTranslation,
    data.userPreferredText,
    data.fromLanguage,
    data.toLanguage,
    data.context || ''
  );
  console.log(`🚀 User made edit - learning preference: "${data.userPreferredText}"`);
  return true;
});

ipcMain.handle('memory:getStats', async () => {
  return translationMemory.getStats();
});

// 🧪 TEST FUNCTIONS - Debug Weight System
ipcMain.handle('memory:debugWeightSystem', async (_: any, text: string) => {
  console.log('\n🧪 === DEBUGGING WEIGHT SYSTEM ===');
  const result = translationMemory.debugWeightSystem(text);
  console.log('=== WEIGHT DEBUG COMPLETE ===\n');
  return result;
});

ipcMain.handle('memory:clearTestData', async () => {
  translationMemory.clearTestData();
  console.log('🧹 Test data cleared');
  return true;
});

ipcMain.handle('memory:getDetailedStats', async () => {
  const stats = translationMemory.getStats();
  console.log('📊 Detailed memory stats requested:', stats);
  return stats;
});

ipcMain.on('clipboard-copy', (event: any, text: string) => {
    console.log('=== CLIPBOARD COPY DEBUG ===');
    console.log('Copying text to clipboard:', text.substring(0, 100) + '...');
    console.log('Full text length:', text.length);
    
    clipboard.writeText(text);
    
    console.log('Text successfully copied to system clipboard');
    console.log('=== END CLIPBOARD COPY DEBUG ===');
});
