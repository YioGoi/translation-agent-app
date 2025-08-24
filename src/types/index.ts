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

export interface UserClipboardHistory {
    text: string;
    timestamp: Date;
}

export interface UserPreferences {
    preferredLanguages: string[];
    translationHistory: UserClipboardHistory[];
}

export interface UserPreference {
    originalWord: string;
    preferredTranslation: string;
    rejectedTranslation?: string;
    context: string;
    fromLanguage: string;
    toLanguage: string;
    frequency: number;
    timestamp: number;
}

export interface StylePreference {
    originalText: string;
    userEditedText: string;
    editType: 'word_substitution' | 'style_change' | 'grammar_fix' | 'structure_change';
    fromLanguage: string;
    toLanguage: string;
    frequency: number;
    timestamp: number;
}

export interface ContextPattern {
    pattern: string;
    preferredStyle: string;
    examples: string[];
    frequency: number;
}

export interface TranslationMemoryStats {
    totalChoices: number;
    wordPreferences: number;
    stylePreferences: number;
    contextPatterns: number;
    recentActivity: number;
}

export interface EditedTranslationData {
    originalText: string;
    aiTranslation: string;
    userPreferredText: string;
    fromLanguage: string;
    toLanguage: string;
    context: string;
}

export interface AcceptedTranslationData {
    originalText: string;
    translatedText: string;
    fromLanguage: string;
    toLanguage: string;
    context: string;
}

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
}

export interface MemoryCorrectionRequest {
    userMessage: string;
    translationContext: {
        originalText: string;
        translatedText: string;
        fromLanguage: string;
        toLanguage: string;
    };
}

// Electron API types
declare global {
  interface Window {
    electronAPI: {
      checkOllamaConnection: () => Promise<boolean>;
      getOllamaModels: () => Promise<string[]>;
      translateText: (request: TranslationRequest) => Promise<TranslationResponse>;
      setOllamaModel: (modelName: string) => Promise<boolean>;
      copyToClipboard: (text: string) => void;
      onDoubleCopy: (callback: (text: string) => void) => void;
      recordEditedTranslation: (data: EditedTranslationData) => Promise<void>;
      recordAcceptedTranslation: (data: AcceptedTranslationData) => Promise<void>;
      getTranslationMemoryStats: () => Promise<TranslationMemoryStats>;
      chatWithMemoryCorrection: (request: MemoryCorrectionRequest) => Promise<string>;
      
      // 🧪 TEST & DEBUG FUNCTIONS
      debugWeightSystem: (text: string) => Promise<any>;
      clearTestData: () => Promise<boolean>;
      getDetailedMemoryStats: () => Promise<any>;
      translationMemoryPrintAllEntries: () => Promise<void>;
    };
  }
}