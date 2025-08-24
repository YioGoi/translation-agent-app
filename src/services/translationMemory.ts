import * as fs from 'fs';
import * as path from 'path';

// 📊 LOGGING INFRASTRUCTURE
class MemoryLogger {
    private logPath: string;

    constructor() {
        const userDataPath = process.env.APPDATA || process.env.HOME || './';
        this.logPath = path.join(userDataPath, 'TranslationAgent', 'memory-debug.log');
        this.ensureLogDirectory();
    }

    private ensureLogDirectory() {
        const dir = path.dirname(this.logPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    log(level: 'INFO' | 'DEBUG' | 'WARN' | 'ERROR', category: string, message: string, data?: any) {
        const timestamp = new Date().toISOString();
        const logEntry = `[${timestamp}] ${level} [${category}] ${message}`;
        const detailedEntry = data ? `${logEntry}\nDATA: ${JSON.stringify(data, null, 2)}\n---\n` : `${logEntry}\n`;

        console.log(`🧠 ${level} [${category}] ${message}`, data || '');

        try {
            fs.appendFileSync(this.logPath, detailedEntry);
        } catch (error) {
            console.error('Failed to write to log file:', error);
        }
    }

    logWeightAnalysis(text: string, fromLang: string, toLang: string, results: any) {
        this.log('DEBUG', 'WEIGHT_ANALYSIS', `Weight analysis for: "${text.substring(0, 50)}..."`, {
            text,
            fromLanguage: fromLang,
            toLanguage: toLang,
            segments: results.segments?.length || 0,
            glossary: results.glossary?.length || 0,
            wordMappings: results.wordMappings?.length || 0,
            totalWeight: results.totalWeight || 0,
            mandatoryRules: results.mandatoryRules || 0
        });
    }

    logLearningSignal(signal: 'ACCEPT' | 'EDIT' | 'IGNORE', weight: number, text: string, details: any) {
        this.log('INFO', 'LEARNING_SIGNAL', `${signal} signal (weight: ${weight}) for: "${text.substring(0, 30)}..."`, details);
    }

    logPromptEnhancement(original: string, enhanced: string, stats: any) {
        this.log('DEBUG', 'PROMPT_ENHANCEMENT', 'Prompt enhanced with memory data', {
            originalLength: original.length,
            enhancedLength: enhanced.length,
            stats
        });
    }

    clear() {
        try {
            if (fs.existsSync(this.logPath)) {
                fs.unlinkSync(this.logPath);
                console.log('🧹 Memory debug log cleared');
            }
        } catch (error) {
            console.error('Failed to clear log:', error);
        }
    }
}

export interface TranslationMemoryEntry {
    id: string;
    originalText: string;
    translatedText: string;
    userPreferredText: string; // What user actually used
    fromLanguage: string;
    toLanguage: string;
    context: string; // Surrounding text for context
    confidence: number; // How confident we are (0-1)
    usageCount: number; // How many times user chose this
    lastUsed: Date;
    wordMappings: WordMapping[]; // Individual word preferences
    style: TranslationStyle;
    userFeedback: 'positive' | 'negative' | 'edited' | 'accepted';
    segments: TextSegment[]; // Segmented learning
    embedding?: number[]; // For similarity search
}

export interface TextSegment {
    original: string;
    translation: string;
    weight: number; // Learning signal strength
    contextBefore: string;
    contextAfter: string;
}

export interface WordMapping {
    original: string;
    translation: string;
    context: string;
    confidence: number;
    usageCount: number;
    weight: number; // + for accepted, ++ for edited, - for ignored
    embedding?: number[]; // For semantic similarity
}

export interface GlossaryEntry {
    term: string;
    translation: string;
    context: string;
    weight: number;
    mandatory: boolean; // Force this translation
}

export interface TranslationStyle {
    formality: 'formal' | 'casual' | 'neutral';
    domain: 'general' | 'technical' | 'business' | 'medical' | 'legal';
    tone: 'friendly' | 'professional' | 'direct';
}

export class TranslationMemory {
    private memoryPath: string;
    private entries: TranslationMemoryEntry[] = [];
    private wordIndex: Map<string, WordMapping[]> = new Map();
    private logger: MemoryLogger; // 📊 ADD LOGGER

    constructor() {
        // Store in user data directory
        const userDataPath = process.env.APPDATA || process.env.HOME || './';
        this.memoryPath = path.join(userDataPath, 'TranslationAgent', 'translation-memory.json');
        this.logger = new MemoryLogger(); // 📊 INITIALIZE LOGGER
        this.ensureDirectoryExists();
        this.loadMemory();

        // 🧪 AUTO-GENERATE TEST DATA ON FIRST RUN
        if (this.entries.length === 0) {
            this.generateTestData();
        }
    }

    private ensureDirectoryExists() {
        const dir = path.dirname(this.memoryPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    private loadMemory() {
        try {
            if (fs.existsSync(this.memoryPath)) {
                const data = fs.readFileSync(this.memoryPath, 'utf8');
                this.entries = JSON.parse(data);
                this.buildWordIndex();
                this.logger.log('INFO', 'MEMORY_LOAD', `Translation memory loaded: ${this.entries.length} entries`);
            }
        } catch (error) {
            this.logger.log('ERROR', 'MEMORY_LOAD', 'Failed to load translation memory', { error: error instanceof Error ? error.message : String(error) });
            this.entries = [];
        }
    }

    private saveMemory() {
        try {
            fs.writeFileSync(this.memoryPath, JSON.stringify(this.entries, null, 2));
            this.logger.log('INFO', 'MEMORY_SAVE', `Translation memory saved: ${this.entries.length} entries`);
        } catch (error) {
            this.logger.log('ERROR', 'MEMORY_SAVE', 'Failed to save translation memory', { error: error instanceof Error ? error.message : String(error) });
        }
    }

    // 🧪 GENERATE TEST DATA FOR WEIGHT SYSTEM TESTING
    private generateTestData() {
        this.logger.log('INFO', 'TEST_DATA', 'Generating test data for weight system demonstration');

        const testData = [
            // High weight (user strongly prefers)
            {
                original: "derinlemesine incelemek",
                ai: "thoroughly examine",
                userPreferred: "in-depth analysis",
                weight: 2.5,
                usageCount: 5
            },
            // Medium weight (user moderately prefers)
            {
                original: "ortaya çıkmak",
                ai: "to appear",
                userPreferred: "to emerge",
                weight: 1.8,
                usageCount: 3
            },
            // Low weight (user slightly prefers)
            {
                original: "değerlendirmek",
                ai: "to assess",
                userPreferred: "to evaluate",
                weight: 1.2,
                usageCount: 2
            },
            // Negative weight (user rejected)
            {
                original: "yaklaşım",
                ai: "approach",
                userPreferred: "methodology",
                weight: -0.5,
                usageCount: 1
            }
        ];

        testData.forEach((test, index) => {
            const entry: TranslationMemoryEntry = {
                id: `test_${index}_${Date.now()}`,
                originalText: `Test cümlesi ${test.original} kullanarak.`,
                translatedText: `Test sentence using ${test.ai}.`,
                userPreferredText: `Test sentence using ${test.userPreferred}.`,
                fromLanguage: 'Turkish',
                toLanguage: 'English',
                context: 'Test context',
                confidence: Math.abs(test.weight) / 2.5, // Convert weight to confidence
                usageCount: test.usageCount,
                lastUsed: new Date(),
                wordMappings: [{
                    original: test.original,
                    translation: test.userPreferred,
                    context: 'test context',
                    confidence: Math.abs(test.weight) / 2.5,
                    usageCount: test.usageCount,
                    weight: test.weight
                }],
                style: { formality: 'neutral', domain: 'general', tone: 'professional' },
                userFeedback: test.weight > 0 ? 'edited' : 'negative',
                segments: [{
                    original: test.original,
                    translation: test.userPreferred,
                    weight: test.weight,
                    contextBefore: 'Test',
                    contextAfter: 'kullanarak'
                }]
            };

            this.entries.push(entry);
            this.logger.log('DEBUG', 'TEST_DATA', `Generated test entry: ${test.original} → ${test.userPreferred}`, {
                weight: test.weight,
                confidence: entry.confidence,
                usageCount: test.usageCount
            });
        });

        this.buildWordIndex();
        this.saveMemory();
        this.logger.log('INFO', 'TEST_DATA', `Generated ${testData.length} test entries for weight system testing`);
    }

    private buildWordIndex() {
        this.wordIndex.clear();
        for (const entry of this.entries) {
            for (const mapping of entry.wordMappings) {
                const key = `${mapping.original.toLowerCase()}_${entry.fromLanguage}_${entry.toLanguage}`;
                if (!this.wordIndex.has(key)) {
                    this.wordIndex.set(key, []);
                }
                this.wordIndex.get(key)!.push(mapping);
            }
        }
    }

    // Called when user copies the output (accepts translation)
    recordAcceptedTranslation(
        originalText: string,
        translatedText: string,
        fromLanguage: string,
        toLanguage: string,
        context: string = ''
    ) {
        const weight = 1.0; // Positive weight for acceptance
        this.logger.logLearningSignal('ACCEPT', weight, originalText, {
            translatedText,
            fromLanguage,
            toLanguage,
            context
        });

        const entry: TranslationMemoryEntry = {
            id: this.generateId(),
            originalText,
            translatedText,
            userPreferredText: translatedText, // User accepted as-is
            fromLanguage,
            toLanguage,
            context,
            confidence: 0.8, // High confidence since user accepted
            usageCount: 1,
            lastUsed: new Date(),
            wordMappings: this.extractWordMappings(originalText, translatedText, fromLanguage, toLanguage),
            style: this.detectStyle(translatedText),
            userFeedback: 'accepted',
            segments: this.createSegments(originalText, translatedText, weight) // Positive weight
        };

        this.addOrUpdateEntry(entry);
        this.logger.log('INFO', 'ACCEPT_TRANSLATION', `Recorded accepted translation: "${originalText}" → "${translatedText}"`);
    }

    // Called when user edits the translation and then copies
    recordEditedTranslation(
        originalText: string,
        aiTranslation: string,
        userPreferredText: string,
        fromLanguage: string,
        toLanguage: string,
        context: string = ''
    ) {
        const weight = 2.0; // Higher weight for conscious edits
        this.logger.logLearningSignal('EDIT', weight, originalText, {
            aiTranslation,
            userPreferredText,
            fromLanguage,
            toLanguage,
            context,
            editStrength: 'HIGH' // User made conscious choice
        });

        const entry: TranslationMemoryEntry = {
            id: this.generateId(),
            originalText,
            translatedText: aiTranslation,
            userPreferredText, // What user actually preferred
            fromLanguage,
            toLanguage,
            context,
            confidence: 0.95, // Very high confidence - user made conscious choice
            usageCount: 1,
            lastUsed: new Date(),
            wordMappings: this.extractWordMappings(originalText, userPreferredText, fromLanguage, toLanguage),
            style: this.detectStyle(userPreferredText),
            userFeedback: 'edited',
            segments: this.createSegments(originalText, userPreferredText, weight) // Higher weight for edits
        };

        this.addOrUpdateEntry(entry);
        this.logger.log('INFO', 'EDIT_TRANSLATION', `Recorded user preference: "${originalText}" → "${userPreferredText}" (edited from "${aiTranslation}")"`);
    }

    // Get translation suggestions based on memory
    getSuggestions(
        text: string,
        fromLanguage: string,
        toLanguage: string,
        context: string = ''
    ): TranslationMemoryEntry[] {
        const suggestions = this.entries
            .filter(entry =>
                entry.fromLanguage === fromLanguage &&
                entry.toLanguage === toLanguage &&
                (entry.originalText.includes(text) || text.includes(entry.originalText))
            )
            .sort((a, b) => b.confidence * b.usageCount - a.confidence * a.usageCount)
            .slice(0, 5);

        return suggestions;
    }

    // Get preferred word mappings
    getWordPreferences(word: string, fromLanguage: string, toLanguage: string): WordMapping[] {
        const key = `${word.toLowerCase()}_${fromLanguage}_${toLanguage}`;
        return this.wordIndex.get(key) || [];
    }

    // Analyze user's style preferences
    getUserStylePreferences(fromLanguage: string, toLanguage: string): string {
        const userEntries = this.entries.filter(entry =>
            entry.fromLanguage === fromLanguage &&
            entry.toLanguage === toLanguage &&
            entry.userFeedback === 'accepted'
        );

        if (userEntries.length === 0) return '';

        // Analyze formality
        const formalCount = userEntries.filter(e => e.style.formality === 'formal').length;
        const casualCount = userEntries.filter(e => e.style.formality === 'casual').length;

        let styleGuide = '';
        if (formalCount > casualCount) {
            styleGuide += 'Use formal, respectful language. ';
        } else if (casualCount > formalCount) {
            styleGuide += 'Use casual, friendly language. ';
        }

        // Analyze domain
        const domains = userEntries.map(e => e.style.domain);
        const commonDomain = domains.reduce((a, b, i, arr) =>
            arr.filter(v => v === a).length >= arr.filter(v => v === b).length ? a : b
        );

        if (commonDomain !== 'general') {
            styleGuide += `Focus on ${commonDomain} terminology. `;
        }

        return styleGuide.trim();
    }

    // Check if we have an exact match that user previously approved
    getExactMatch(text: string, fromLanguage: string, toLanguage: string): string | null {
        const exactMatch = this.entries.find(entry =>
            entry.originalText.toLowerCase() === text.toLowerCase() &&
            entry.fromLanguage === fromLanguage &&
            entry.toLanguage === toLanguage &&
            entry.confidence > 0.8
        );

        if (exactMatch) {
            // Update usage count
            exactMatch.usageCount++;
            exactMatch.lastUsed = new Date();
            this.saveMemory();

            console.log(`🎯 INSTANT MATCH! Using learned translation: "${exactMatch.userPreferredText}"`);
            return exactMatch.userPreferredText;
        }

        return null;
    }

    // 🚀 ENHANCED: Build dynamic glossary + system prompt with mandatory rules
    enhancePrompt(
        originalText: string,
        fromLanguage: string,
        toLanguage: string
    ): string {
        this.logger.log('DEBUG', 'PROMPT_START', `Starting prompt enhancement for: "${originalText.substring(0, 50)}..."`);

        // 🔍 STEP 1: Find similar segments using weight-based ranking
        const relevantSegments = this.findSimilarSegments(originalText, fromLanguage, toLanguage);
        this.logger.log('DEBUG', 'SEGMENTS_FOUND', `Found ${relevantSegments.length} relevant segments`, {
            segments: relevantSegments.map(s => ({ original: s.original, translation: s.translation, weight: s.weight }))
        });

        // 📚 STEP 2: Build dynamic glossary from high-weight segments
        const glossary = this.buildDynamicGlossary(originalText, relevantSegments);
        this.logger.log('DEBUG', 'GLOSSARY_BUILT', `Built glossary with ${glossary.length} entries`, {
            glossary: glossary.map(g => ({ term: g.term, translation: g.translation, weight: g.weight, mandatory: g.mandatory }))
        });

        // 🎯 STEP 3: Get word preferences with confidence weights
        const wordPreferences = this.getHighConfidenceWordPreferences(originalText, fromLanguage, toLanguage);
        this.logger.log('DEBUG', 'WORD_PREFS', `Found ${wordPreferences.length} word preferences`, {
            preferences: wordPreferences.map(w => ({ original: w.original, translation: w.translation, weight: w.weight, confidence: w.confidence }))
        });

        // 📊 CALCULATE TOTAL WEIGHT IMPACT
        const totalWeight = relevantSegments.reduce((sum, s) => sum + s.weight, 0) +
            wordPreferences.reduce((sum, w) => sum + w.weight, 0);
        const mandatoryRules = glossary.filter(g => g.mandatory).length;

        this.logger.logWeightAnalysis(originalText, fromLanguage, toLanguage, {
            segments: relevantSegments,
            glossary,
            wordMappings: wordPreferences,
            totalWeight,
            mandatoryRules,
            impactLevel: totalWeight > 3 ? 'HIGH' : totalWeight > 1 ? 'MEDIUM' : 'LOW'
        });

        // 🏗️ STEP 4: Build system prompt with mandatory translation rules
        let systemPrompt = `You are a professional translator. Translate from ${fromLanguage} to ${toLanguage}.`;

        if (glossary.length > 0) {
            systemPrompt += `\n\nMANDATORY TRANSLATION RULES (follow these exactly):\n`;
            glossary.forEach(entry => {
                if (entry.mandatory) {
                    systemPrompt += `• "${entry.term}" MUST be translated as "${entry.translation}" [WEIGHT: ${entry.weight.toFixed(1)}]\n`;
                    this.logger.log('DEBUG', 'MANDATORY_RULE', `Applied mandatory rule: ${entry.term} → ${entry.translation}`);
                } else {
                    systemPrompt += `• "${entry.term}" → "${entry.translation}" (preferred, strength: ${entry.weight.toFixed(1)})\n`;
                }
            });
        }

        if (wordPreferences.length > 0) {
            systemPrompt += `\n\nPREFERRED WORD MAPPINGS:\n`;
            wordPreferences.forEach(pref => {
                systemPrompt += `• "${pref.original}" → "${pref.translation}" (confidence: ${pref.confidence.toFixed(1)}, weight: ${pref.weight.toFixed(1)})\n`;
            });
        }

        // 📝 STEP 5: Build complete prompt with multi-paragraph emphasis
        let enhancedPrompt = systemPrompt + `

CRITICAL TRANSLATION INSTRUCTIONS:
- Translate the ENTIRE text below, including ALL paragraphs and sentences
- Do NOT stop after the first sentence or paragraph
- Translate EVERY WORD including common English words (like "familiar", "performance", etc.)
- Use proper ${toLanguage} equivalents for ALL English words - do NOT leave any English words untranslated
- Preserve the original formatting, line breaks, and paragraph structure
- Maintain consistent tone and style throughout the COMPLETE translation
- Return ONLY the full translation, no explanations or comments

TEXT TO TRANSLATE (COMPLETE - TRANSLATE EVERY WORD):
---
${originalText}
---

COMPLETE ${toLanguage.toUpperCase()} TRANSLATION (NO ENGLISH WORDS LEFT):`;

        const stats = {
            segments: relevantSegments.length,
            glossaryEntries: glossary.length,
            wordMappings: wordPreferences.length,
            totalWeight,
            mandatoryRules,
            promptLength: enhancedPrompt.length
        };

        this.logger.logPromptEnhancement(originalText, enhancedPrompt, stats);
        this.logger.log('INFO', 'PROMPT_ENHANCED', `🧠 Enhanced prompt with ${stats.segments} segments, ${stats.glossaryEntries} glossary entries, ${stats.wordMappings} word mappings (Total Weight: ${totalWeight.toFixed(1)})`);

        return enhancedPrompt;
    }

    private addOrUpdateEntry(entry: TranslationMemoryEntry) {
        // Check if similar entry exists
        const existingIndex = this.entries.findIndex(e =>
            e.originalText.toLowerCase() === entry.originalText.toLowerCase() &&
            e.fromLanguage === entry.fromLanguage &&
            e.toLanguage === entry.toLanguage
        );

        if (existingIndex >= 0) {
            // Update existing entry
            const existing = this.entries[existingIndex];
            // If the new record is an edit, overwrite all important fields
            if (entry.userFeedback === 'edited') {
                existing.userPreferredText = entry.userPreferredText;
                existing.translatedText = entry.translatedText;
                existing.confidence = entry.confidence;
                existing.usageCount = existing.usageCount + 1;
                existing.lastUsed = new Date();
                existing.wordMappings = entry.wordMappings;
                existing.segments = entry.segments;
                existing.userFeedback = 'edited';
            } else {
                // Only increase usageCount and confidence
                existing.usageCount++;
                existing.lastUsed = new Date();
                existing.confidence = Math.min(1.0, existing.confidence + 0.1);
                // If userPreferredText has changed, update it
                if (existing.userPreferredText !== entry.userPreferredText) {
                    existing.userPreferredText = entry.userPreferredText;
                    existing.wordMappings = entry.wordMappings;
                }
            }
        } else {
            // Add new entry
            this.entries.push(entry);
        }

        this.buildWordIndex();
        this.saveMemory();
    }

    private extractWordMappings(
        original: string,
        translation: string,
        fromLanguage: string,
        toLanguage: string
    ): WordMapping[] {
        // 🔧 DISABLED: Word-level mapping is too aggressive and causes incorrect translations
        // Instead, focus on phrase-level and context-based learning
        return [];

        /*
        // OLD AGGRESSIVE APPROACH - DISABLED
        const mappings: WordMapping[] = [];
        const originalWords = original.split(/\s+/);
        const translationWords = translation.split(/\s+/);
    
        // Simple word alignment (can be improved with more sophisticated algorithms)
        for (let i = 0; i < originalWords.length && i < translationWords.length; i++) {
          const originalWord = originalWords[i].toLowerCase().replace(/[.,!?]/g, '');
          const translationWord = translationWords[i].toLowerCase().replace(/[.,!?]/g, '');
          
          if (originalWord && translationWord) {
            mappings.push({
              original: originalWord,
              translation: translationWord,
              context: original,
              confidence: 0.7,
              usageCount: 1,
              weight: 1.0 // Default positive weight
            });
          }
        }
    
        return mappings;
        */
    }

    // 🧠 NEW: Create text segments for fine-grained learning
    private createSegments(originalText: string, translatedText: string, weight: number): TextSegment[] {
        // 🎯 IMPROVED: Focus on meaningful phrases, not individual words
        const segments: TextSegment[] = [];

        // Only create segments for specific meaningful phrases that the user explicitly corrected
        // This prevents over-aggressive learning from partial translations

        // For now, create a single segment for the entire text if it's short enough
        if (originalText.length < 100) {
            segments.push({
                original: originalText.toLowerCase(),
                translation: translatedText.toLowerCase(),
                weight,
                contextBefore: '',
                contextAfter: ''
            });
        }

        // 🎯 TODO: Add more sophisticated phrase extraction based on:
        // - User edits (only what the user actually changed)
        // - Named entities (companies, products, etc.)
        // - Technical terms
        // - Domain-specific vocabulary

        return segments;
    }

    private extractKeyPhrases(text: string): string[] {
        // Simple extraction - can be enhanced with NLP
        const words = text.toLowerCase().split(/\s+/);
        const keyPhrases = [];

        // Single important words
        for (const word of words) {
            if (word.length > 4) { // Focus on longer, more meaningful words
                keyPhrases.push(word);
            }
        }

        return keyPhrases;
    }

    private findCorrespondingTranslation(phrase: string, originalText: string, translatedText: string): string {
        // Simple heuristic - can be improved with alignment algorithms
        const originalIndex = originalText.toLowerCase().indexOf(phrase);
        if (originalIndex === -1) return '';

        // Rough position mapping
        const relativePosition = originalIndex / originalText.length;
        const translatedPosition = Math.floor(relativePosition * translatedText.length);

        // Extract surrounding words as potential translation
        const translatedWords = translatedText.split(/\s+/);
        const wordIndex = Math.floor((translatedPosition / translatedText.length) * translatedWords.length);

        return translatedWords[wordIndex] || '';
    }

    private detectStyle(text: string): TranslationStyle {
        // Simple style detection (can be enhanced with ML)
        const formalWords = ['please', 'kindly', 'would', 'could', 'respectfully'];
        const casualWords = ['hey', 'yeah', 'ok', 'cool', 'awesome'];
        const technicalWords = ['algorithm', 'database', 'implementation', 'configuration'];

        const lowerText = text.toLowerCase();

        let formality: 'formal' | 'casual' | 'neutral' = 'neutral';
        if (formalWords.some(word => lowerText.includes(word))) formality = 'formal';
        if (casualWords.some(word => lowerText.includes(word))) formality = 'casual';

        let domain: 'general' | 'technical' | 'business' | 'medical' | 'legal' = 'general';
        if (technicalWords.some(word => lowerText.includes(word))) domain = 'technical';

        return {
            formality,
            domain,
            tone: 'friendly'
        };
    }

    private generateId(): string {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    // Analytics with weight analysis
    getStats() {
        const positiveWeights = this.entries.flatMap(e => e.segments).filter(s => s.weight > 0);
        const negativeWeights = this.entries.flatMap(e => e.segments).filter(s => s.weight < 0);
        const highImpactEntries = this.entries.filter(e => e.segments.some(s => s.weight > 1.5));

        const stats = {
            totalEntries: this.entries.length,
            totalWords: this.wordIndex.size,
            totalSegments: this.entries.flatMap(e => e.segments).length,
            positiveSignals: positiveWeights.length,
            negativeSignals: negativeWeights.length,
            highImpactEntries: highImpactEntries.length,
            averageWeight: positiveWeights.length > 0 ? positiveWeights.reduce((sum, s) => sum + s.weight, 0) / positiveWeights.length : 0,
            strongestPreferences: this.entries
                .flatMap(e => e.segments)
                .sort((a, b) => b.weight - a.weight)
                .slice(0, 5)
                .map(s => ({ original: s.original, translation: s.translation, weight: s.weight })),
            mostUsedTranslations: this.entries
                .sort((a, b) => b.usageCount - a.usageCount)
                .slice(0, 5)
                .map(e => ({
                    original: e.originalText.substring(0, 30) + '...',
                    preferred: e.userPreferredText.substring(0, 30) + '...',
                    uses: e.usageCount,
                    confidence: e.confidence
                }))
        };

        this.logger.log('INFO', 'MEMORY_STATS', 'Memory statistics requested', stats);
        return stats;
    }

    // 🧪 TEST UTILITIES
    clearTestData() {
        this.entries = this.entries.filter(e => !e.id.startsWith('test_'));
        this.buildWordIndex();
        this.saveMemory();
        this.logger.log('INFO', 'TEST_CLEANUP', 'Test data cleared from memory');
    }

    debugWeightSystem(text: string, fromLanguage: string = 'Turkish', toLanguage: string = 'English') {
        this.logger.log('DEBUG', 'WEIGHT_DEBUG', `=== WEIGHT SYSTEM DEBUG FOR: "${text}" ===`);

        const segments = this.findSimilarSegments(text, fromLanguage, toLanguage);
        const glossary = this.buildDynamicGlossary(text, segments);
        const wordPrefs = this.getHighConfidenceWordPreferences(text, fromLanguage, toLanguage);

        console.log('\n🧪 === WEIGHT SYSTEM DEBUG ===');
        console.log(`📝 Input: "${text}"`);
        console.log(`🔍 Found ${segments.length} relevant segments:`);
        segments.forEach(s => console.log(`  - "${s.original}" → "${s.translation}" (weight: ${s.weight})`));

        console.log(`📚 Generated ${glossary.length} glossary entries:`);
        glossary.forEach(g => console.log(`  - "${g.term}" → "${g.translation}" (weight: ${g.weight}, mandatory: ${g.mandatory})`));

        console.log(`🎯 Found ${wordPrefs.length} word preferences:`);
        wordPrefs.forEach(w => console.log(`  - "${w.original}" → "${w.translation}" (weight: ${w.weight}, confidence: ${w.confidence})`));

        const totalWeight = segments.reduce((sum, s) => sum + s.weight, 0);
        console.log(`⚖️ Total Weight Impact: ${totalWeight.toFixed(1)}`);
        console.log('=== END DEBUG ===\n');

        return { segments, glossary, wordPrefs, totalWeight };
    }

    private findSimilarSegments(text: string, fromLanguage: string, toLanguage: string): TextSegment[] {
        // Collect all segments from relevant entries
        const allSegments: TextSegment[] = [];
        this.entries.forEach(entry => {
            if (entry.fromLanguage === fromLanguage && entry.toLanguage === toLanguage) {
                allSegments.push(...entry.segments);
            }
        });

        // Simple keyword-based similarity (can be enhanced with embeddings)
        const keywords = text.toLowerCase().split(/\s+/).filter(word => word.length > 3);

        return allSegments.filter(segment => {
            const segmentWords = segment.original.toLowerCase().split(/\s+/);
            const overlap = keywords.filter(word => segmentWords.includes(word));
            return overlap.length > 0;
        }).sort((a, b) => b.weight - a.weight).slice(0, 10); // Top 10 by weight
    }

    private buildDynamicGlossary(text: string, segments: TextSegment[]): GlossaryEntry[] {
        const glossary: GlossaryEntry[] = [];
        const textWords = text.toLowerCase().split(/\s+/);

        segments.forEach(segment => {
            if (textWords.includes(segment.original.toLowerCase())) {
                glossary.push({
                    term: segment.original,
                    translation: segment.translation,
                    context: segment.contextBefore + ' ' + segment.contextAfter,
                    weight: segment.weight,
                    mandatory: segment.weight > 1.5 // High-weight = mandatory
                });
            }
        });

        // Remove duplicates, keep highest weight
        const uniqueGlossary = new Map<string, GlossaryEntry>();
        glossary.forEach(entry => {
            const existing = uniqueGlossary.get(entry.term);
            if (!existing || entry.weight > existing.weight) {
                uniqueGlossary.set(entry.term, entry);
            }
        });

        return Array.from(uniqueGlossary.values());
    }

    private getHighConfidenceWordPreferences(text: string, fromLanguage: string, toLanguage: string): WordMapping[] {
        const textWords = text.toLowerCase().split(/\s+/);
        const allMappings: WordMapping[] = [];

        this.entries.forEach(entry => {
            if (entry.fromLanguage === fromLanguage && entry.toLanguage === toLanguage) {
                allMappings.push(...entry.wordMappings);
            }
        });

        // Filter relevant, high-confidence mappings
        return allMappings.filter(mapping =>
            textWords.includes(mapping.original.toLowerCase()) &&
            mapping.confidence > 0.6 &&
            mapping.weight > 0
        ).sort((a, b) => b.weight * b.confidence - a.weight * a.confidence)
            .slice(0, 5); // Top 5 word preferences
    }

    /**
   * Prints all memory entries to the console for debugging.
   */
    public printAllEntries(): void {
        console.log('=== TRANSLATION MEMORY ENTRIES ===');
        this.entries.forEach((entry: TranslationMemoryEntry, idx: number) => {
            console.log(`Entry #${idx + 1}:`);
            console.log({
                originalText: entry.originalText,
                translatedText: entry.translatedText,
                userPreferredText: entry.userPreferredText,
                fromLanguage: entry.fromLanguage,
                toLanguage: entry.toLanguage,
                context: entry.context,
                confidence: entry.confidence,
                usageCount: entry.usageCount,
                lastUsed: entry.lastUsed,
                wordMappings: entry.wordMappings,
                userFeedback: entry.userFeedback
            });
        });
        console.log('=== END OF MEMORY ===');
    }
}
