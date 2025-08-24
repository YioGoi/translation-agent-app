import React, { useState, useEffect, useRef } from 'react';
import { TranslationRequest } from '../../types/index';

// Debug: Print all translation memory entries
const printAllMemoryEntries = async () => {
    await window.electronAPI.translationMemoryPrintAllEntries();
    alert('Memory entries printed to main process console.');
};

interface TranslationPanelProps {
    onCopy: (text: string) => void;
    onDoubleCopy: () => void;
}

const TranslationPanel: React.FC<TranslationPanelProps> = ({
    onCopy,
    onDoubleCopy,
    // isOllamaConnected
}) => {
    const [inputText, setInputText] = useState('');
    const [translatedText, setTranslatedText] = useState('');
    const [isTranslating, setIsTranslating] = useState(false);
    const [fromLanguage, setFromLanguage] = useState('English');
    const [toLanguage, setToLanguage] = useState('Turkish');
    const [memoryStats, setMemoryStats] = useState<any>(null);
    const [autoTranslate, setAutoTranslate] = useState(true);
    const translationDelay = 1500; // ms

    // 🧠 LEARNING STATE
    const [aiTranslation, setAiTranslation] = useState(''); // Store the AI's original translation
    const [hasUserEdited, setHasUserEdited] = useState(false); // Track if user edited

    // Refs for debouncing
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);
    const lastTranslationRef = useRef<{ text: string; from: string; to: string }>({ text: '', from: '', to: '' });

    const languages = [
        'English', 'Spanish', 'French', 'German', 'Italian', 'Portuguese',
        'Russian', 'Chinese', 'Japanese', 'Korean', 'Arabic', 'Turkish'
    ];

    // Load memory stats on component mount
    useEffect(() => {
        const loadMemoryStats = async () => {
            try {
                const stats = await window.electronAPI.getTranslationMemoryStats();
                setMemoryStats(stats);
            } catch (error) {
                console.error('Error loading memory stats:', error);
            }
        };

        loadMemoryStats();
        // Refresh stats every 30 seconds
        const interval = setInterval(loadMemoryStats, 30000);
        return () => clearInterval(interval);
    }, []);

    // Update the selected model when available models change
    useEffect(() => {
        // Model selection dropdown removed
    }, []);

    // Update the model when user changes selection

    // Auto-translation effect
    useEffect(() => {
        if (!autoTranslate || !inputText.trim()) {
            return;
        }

        // Clear existing timeout
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
        }

        // Check if we need to translate (text or languages changed)
        const needsTranslation =
            inputText !== lastTranslationRef.current.text ||
            fromLanguage !== lastTranslationRef.current.from ||
            toLanguage !== lastTranslationRef.current.to;

        if (needsTranslation) {
            // Set a new timeout for auto-translation
            timeoutRef.current = setTimeout(() => {
                handleAutoTranslate();
            }, translationDelay);
        }

        // Cleanup function
        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, [inputText, fromLanguage, toLanguage, autoTranslate, translationDelay]);

    // Handle double-copy event from main process
    useEffect(() => {
        const handleDoubleCopy = (text: string) => {
            // Set the clipboard text as input
            setInputText(text);
            // Call the parent's callback
            onDoubleCopy();
            // If auto-translate is enabled, it will trigger automatically via the auto-translate effect
            // If not, the user can manually translate
        };

        // Register the event listener
        window.electronAPI.onDoubleCopy(handleDoubleCopy);
    }, []);

    const handleAutoTranslate = async () => {
        if (!inputText.trim() || isTranslating) return;

        // Avoid duplicate translations
        if (
            inputText === lastTranslationRef.current.text &&
            fromLanguage === lastTranslationRef.current.from &&
            toLanguage === lastTranslationRef.current.to
        ) {
            return;
        }

        setIsTranslating(true);
        try {
            const request: TranslationRequest = {
                text: inputText,
                fromLanguage,
                toLanguage
            };

            const response = await window.electronAPI.translateText(request);

            if (response.success) {
                setTranslatedText(response.translatedText);
                // Update last translation reference
                lastTranslationRef.current = {
                    text: inputText,
                    from: fromLanguage,
                    to: toLanguage
                };
            } else {
                setTranslatedText(`Error: ${response.error || 'Translation failed'}`);
            }
        } catch (error) {
            console.error('Auto-translation error:', error);
            setTranslatedText('Error: Failed to connect to translation service');
        } finally {
            setIsTranslating(false);
        }
    };

    const handleInputChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
        setInputText(event.target.value);

        // Clear translation if input is empty
        if (!event.target.value.trim()) {
            setTranslatedText('');
            lastTranslationRef.current = { text: '', from: '', to: '' };
        }
    };

    const handleTranslate = async () => {
        if (!inputText.trim()) return;

        // Force translation even if it's the same as last one
        setIsTranslating(true);
        setHasUserEdited(false); // Reset edit tracking
        try {
            const request: TranslationRequest = {
                text: inputText,
                fromLanguage,
                toLanguage
            };

            const response = await window.electronAPI.translateText(request);

            if (response.success) {
                // 🧠 Store both AI translation and final result
                setAiTranslation(response.translatedText);
                setTranslatedText(response.translatedText);

                console.log(`🤖 AI Translation: "${response.translatedText}"`);

                lastTranslationRef.current = {
                    text: inputText,
                    from: fromLanguage,
                    to: toLanguage
                };
            } else {
                setTranslatedText(`Error: ${response.error || 'Translation failed'}`);
            }
        } catch (error) {
            console.error('Translation error:', error);
            setTranslatedText('Error: Failed to connect to translation service');
        } finally {
            setIsTranslating(false);
        }
    };

    // 🎯 Handle user editing the translated text
    const handleTranslatedTextChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
        const newValue = event.target.value;
        setTranslatedText(newValue);

        // Mark as user edited if different from AI translation
        if (aiTranslation && newValue !== aiTranslation) {
            setHasUserEdited(true);
            console.log('🖊️ User editing translation:', newValue.substring(0, 50) + '...');
        } else if (newValue === aiTranslation) {
            setHasUserEdited(false);
            console.log('🔄 User reverted to original AI translation');
        }
    };

    const handleCopyTranslation = async () => {
        if (translatedText && translatedText.trim() && !isTranslating) {
            console.log('Copying TRANSLATED text:', translatedText.substring(0, 50) + '...');
            onCopy(translatedText);

            // 🧠 LEARNING: Record user feedback
            if (inputText && translatedText) {
                if (hasUserEdited && aiTranslation !== translatedText) {
                    // User edited the translation - record their preference
                    console.log('🎯 Learning: User edited translation');
                    await window.electronAPI.recordEditedTranslation({
                        originalText: inputText,
                        aiTranslation: aiTranslation,
                        userPreferredText: translatedText,
                        fromLanguage,
                        toLanguage,
                        context: '' // Could add surrounding context later
                    });
                } else {
                    // User accepted AI translation as-is
                    console.log('✅ Learning: User accepted AI translation');
                    await window.electronAPI.recordAcceptedTranslation({
                        originalText: inputText,
                        translatedText: translatedText,
                        fromLanguage,
                        toLanguage,
                        context: ''
                    });
                }
            }
        }
    };

    const swapLanguages = () => {
        setFromLanguage(toLanguage);
        setToLanguage(fromLanguage);
        setInputText(translatedText);
        setTranslatedText(inputText);
        // Reset translation reference to force new translation
        lastTranslationRef.current = { text: '', from: '', to: '' };
    };

    const clearAll = () => {
        setInputText('');
        setTranslatedText('');
        lastTranslationRef.current = { text: '', from: '', to: '' };
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
        }
    };

    const toggleAutoTranslate = () => {
        setAutoTranslate(!autoTranslate);
        if (!autoTranslate && inputText.trim()) {
            // If enabling auto-translate, trigger immediate translation
            setTimeout(() => handleAutoTranslate(), 100);
        }
    };

    return (
        <div className="translation-panel">
            {/* Controls Row */}
            <div className="controls-row">
                {/* Auto-translate toggle */}
                <label className="auto-translate-toggle">
                    <input
                        type="checkbox"
                        checked={autoTranslate}
                        onChange={toggleAutoTranslate}
                    />
                    <span>
                        {autoTranslate ? '🤖 Auto' : '⏸️ Manual'}
                    </span>
                </label>

                {/* Language selectors */}
                <select
                    value={fromLanguage}
                    onChange={(e) => setFromLanguage(e.target.value)}
                    className="control-select"
                >
                    {languages.map(lang => (
                        <option key={lang} value={lang}>{lang}</option>
                    ))}
                </select>

                <button
                    onClick={swapLanguages}
                    className="swap-button"
                >
                    ⇄
                </button>

                <select
                    value={toLanguage}
                    onChange={(e) => setToLanguage(e.target.value)}
                    className="control-select"
                >
                    {languages.map(lang => (
                        <option key={lang} value={lang}>{lang}</option>
                    ))}
                </select>

                {/* Model selector removed */}

                {/* 🧠 Memory Stats */}
                {memoryStats && (
                    <div className="memory-stats" title="Translation Memory Learning Progress">
                        <span className="memory-icon">🧠</span>
                        <span className="memory-count">{memoryStats.totalChoices || 0}</span>
                    </div>
                )}

                {/* Translation status */}
                {isTranslating && (
                    <div className="translation-status">
                        <span className="spinner">🔄</span>
                        <span>Translating...</span>
                    </div>
                )}
            </div>

            {/* Translation Areas */}
            <div className="translation-areas">
                {/* Input Panel */}
                <div className="translation-area">
                    <h3 className="area-title">
                        📝 {fromLanguage}
                        {autoTranslate && <span className="status-badge auto">⚡ Auto</span>}
                    </h3>
                    <textarea
                        value={inputText}
                        onChange={handleInputChange}
                        placeholder={autoTranslate
                            ? `Type in ${fromLanguage}... (auto-translates after ${translationDelay / 1000}s)`
                            : `Enter text in ${fromLanguage}...`
                        }
                        className={`area-input ${autoTranslate && isTranslating ? 'translating' : ''}`}
                    />
                </div>

                {/* Output Panel */}
                <div className="translation-area">
                    <h3 className="area-title">
                        🌐 {toLanguage}
                        {translatedText && <span className="status-badge success">✅</span>}
                        {hasUserEdited && <span className="status-badge edited">✏️ Edited</span>}
                    </h3>
                    {isTranslating ? (
                        <div className="area-output translating">
                            <div className="translating-indicator">
                                <div className="spinner">🔄</div>
                                <div>Translating...</div>
                            </div>
                        </div>
                    ) : (
                        <textarea
                            value={translatedText}
                            onChange={handleTranslatedTextChange}
                            placeholder={translatedText ? 'Edit translation...' : 'Translation will appear here...'}
                            className={`area-input ${hasUserEdited ? 'user-edited' : ''}`}
                            style={{
                                minHeight: '120px',
                                backgroundColor: hasUserEdited ? '#fff3cd' : '#f8f9fa',
                                border: hasUserEdited ? '2px solid #ffc107' : '1px solid #ced4da'
                            }}
                        />
                    )}
                </div>
            </div>

            {/* Action Buttons */}
            <div className="action-buttons">
                {!autoTranslate && (
                    <button
                        onClick={handleTranslate}
                        disabled={!inputText.trim() || isTranslating}
                        className="btn btn-primary"
                    >
                        {isTranslating ? '🔄 Translating...' : '🌐 Translate'}
                    </button>
                )}

                <button
                    onClick={handleCopyTranslation}
                    disabled={!translatedText || isTranslating}
                    className="btn btn-secondary"
                >
                    📋 Copy
                </button>

                <button
                    onClick={clearAll}
                    className="btn btn-danger"
                >
                    🗑️ Clear
                </button>
                {/* Debug Button: Print all memory entries */}
                <button
                    onClick={printAllMemoryEntries}
                    className="btn btn-warning"
                    style={{ marginLeft: '8px' }}
                >
                    🧠 Debug Memory
                </button>
            </div>
        </div>
    );
};

export default TranslationPanel;