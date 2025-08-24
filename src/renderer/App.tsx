import React, { useState, useEffect } from 'react';
import TranslationPanel from './components/TranslationPanel';

const App: React.FC = () => {
    const [copiedText, setCopiedText] = useState<string>('');
    const [isOllamaConnected, setIsOllamaConnected] = useState<boolean>(false);

    useEffect(() => {
        // Check Ollama connection on startup
        checkOllamaConnection();
    }, []);

    const checkOllamaConnection = async () => {
        try {
            const connected = await window.electronAPI.checkOllamaConnection();
            setIsOllamaConnected(connected);
        } catch (error) {
            console.error('Failed to check Ollama connection:', error);
            setIsOllamaConnected(false);
        }
    };

    // Model loading removed

    const handleCopy = (text: string) => {
        setCopiedText(text);
        window.electronAPI.copyToClipboard(text);
    };

    const handleDoubleCopy = () => {
        // Logic to bring the app to the front can be added here
    };

    return (
        <div className="app-container">
            {/* Header */}
            <div className="app-header">
                <h1 className="app-title">
                    🌐 Translation Agent
                </h1>
                {/* Status indicator for Ollama removed */}
            </div>

            {/* Main Content */}
            <div className="main-content">
                <TranslationPanel 
                    onCopy={handleCopy} 
                    onDoubleCopy={handleDoubleCopy}
                />
            </div>
        </div>
    );
};

export default App;