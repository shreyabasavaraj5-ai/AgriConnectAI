import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Globe,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AssistantAPI, extractErrorMessage } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useSpeech } from '../hooks/useSpeech';

export default function AgriAIAssistantWidget({ compact = false }) {
  const { language, languages, t } = useLanguage();
  const { showToast } = useToast();
  const [chatLang, setChatLang] = useState(language);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [provider, setProvider] = useState('local-fallback');
  const [suggestions, setSuggestions] = useState([
    'What is the current Rice and Tomato market price?',
    'Which market gives the best price for my crops?',
    'How does live bidding work on AgriConnect AI?',
    'How do I earn and redeem farmer reward points?',
  ]);
  const bottomRef = useRef(null);
  const sessionId = 'agriconnect_web';

  useEffect(() => {
    setChatLang(language);
  }, [language]);

  const selectedLangMeta = languages.find((l) => l.code === chatLang) || languages[0];
  const {
    sttSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  } = useSpeech(selectedLangMeta.speechCode);

  useEffect(() => {
    let active = true;
    async function loadHistory() {
      try {
        const hist = await AssistantAPI.history(sessionId);
        if (active && hist.length > 0) {
          setMessages(hist);
        } else if (active) {
          setMessages([
            {
              id: 'welcome',
              sender: 'assistant',
              message:
                'Namaste! I am Agri AI Assistant. Ask me about mandi crop prices, best markets to sell, live bidding rules, comparing your offers, reward points, or farming equipment. You can type or use the microphone button!',
              language: chatLang,
            },
          ]);
        }
      } catch {
        // ignore initial load error
      }
    }
    loadHistory();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textToSend) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || sending) return;

    const userMsg = {
      id: `u_${Date.now()}`,
      sender: 'user',
      message: trimmed,
      language: chatLang,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await AssistantAPI.chat({
        message: trimmed,
        language: chatLang,
        session_id: sessionId,
      });
      setProvider(res.provider);
      if (res.suggested_questions?.length) {
        setSuggestions(res.suggested_questions);
      }
      const botMsg = {
        id: `a_${Date.now()}`,
        sender: 'assistant',
        message: res.reply,
        language: res.language,
      };
      setMessages((prev) => [...prev, botMsg]);
      if (autoSpeak && ttsSupported) {
        speak(res.reply);
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to reach Agri AI Assistant.'), 'error');
    } finally {
      setSending(false);
    }
  };

  const handleVoiceInput = () => {
    if (isListening) {
      stopListening();
      return;
    }
    startListening(
      (transcript) => {
        setInput(transcript);
        sendMessage(transcript);
      },
      (errMsg) => showToast(errMsg, 'info')
    );
  };

  const handleClear = async () => {
    try {
      await AssistantAPI.clear(sessionId);
      setMessages([
        {
          id: 'welcome_reset',
          sender: 'assistant',
          message: 'Chat cleared! How can I assist you with farming prices, bids, or equipment today?',
          language: chatLang,
        },
      ]);
      showToast('Chat history cleared.', 'success');
    } catch {
      showToast('Could not clear chat history.', 'error');
    }
  };

  return (
    <div className={`card flex flex-col overflow-hidden p-0 ${compact ? 'h-[560px]' : 'h-[660px]'}`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-agri-100 bg-gradient-to-r from-agri-800 to-agri-700 px-5 py-4 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
            <Bot className="h-6 w-6 text-agri-100" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold">Agri AI Assistant</h3>
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                {provider === 'local-fallback' ? 'Smart Built-in AI' : provider.toUpperCase()}
              </span>
            </div>
            <p className="text-xs text-agri-100">
              Multilingual voice & market advisor • {selectedLangMeta.nativeName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex items-center">
            <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-agri-200" />
            <select
              aria-label="Assistant language"
              value={chatLang}
              onChange={(e) => setChatLang(e.target.value)}
              className="rounded-lg border border-white/20 bg-white/10 py-1.5 pl-8 pr-2 text-xs font-semibold text-white focus:outline-none"
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code} className="text-slate-900">
                  {l.nativeName} ({l.name})
                </option>
              ))}
            </select>
          </div>

          {ttsSupported && (
            <button
              onClick={() => {
                if (isSpeaking) stopSpeaking();
                setAutoSpeak((v) => !v);
              }}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors flex items-center gap-1 ${
                autoSpeak ? 'bg-white text-agri-800' : 'bg-white/15 text-white hover:bg-white/25'
              }`}
              title="Toggle automatic voice replies"
            >
              {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{autoSpeak ? 'Voice On' : 'Voice Off'}</span>
            </button>
          )}

          <button
            onClick={handleClear}
            className="rounded-lg bg-white/15 p-1.5 text-white hover:bg-white/25"
            title="Clear chat history"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-earth-50/70 p-4">
        {messages.map((m) => {
          const isUser = m.sender === 'user';
          return (
            <div key={m.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                  isUser
                    ? 'bg-agri-700 text-white rounded-br-sm'
                    : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-sm'
                }`}
              >
                <p className="whitespace-pre-line">{m.message}</p>
                {!isUser && ttsSupported && (
                  <div className="mt-2 flex items-center justify-end">
                    <button
                      onClick={() => (isSpeaking ? stopSpeaking() : speak(m.message))}
                      className="inline-flex items-center gap-1 rounded-lg bg-agri-50 px-2 py-1 text-[11px] font-semibold text-agri-800 hover:bg-agri-100"
                    >
                      <Volume2 className="h-3 w-3" />
                      {t('listenReply')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-agri-600" />
              Agri AI Assistant is analyzing market & platform data...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Suggested Questions */}
      <div className="border-t border-slate-100 bg-white px-4 py-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-agri-600" />
          {suggestions.map((q, idx) => (
            <button
              key={idx}
              onClick={() => sendMessage(q)}
              className="shrink-0 rounded-full border border-agri-200 bg-agri-50/70 px-3 py-1 text-xs font-medium text-agri-800 hover:bg-agri-100 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
      >
        <button
          type="button"
          onClick={handleVoiceInput}
          title={sttSupported ? 'Voice input' : 'Voice input not supported in this browser'}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all ${
            isListening
              ? 'border-red-500 bg-red-600 text-white animate-pulse'
              : sttSupported
              ? 'border-agri-200 bg-agri-50 text-agri-800 hover:bg-agri-100'
              : 'border-slate-200 bg-slate-100 text-slate-400'
          }`}
        >
          {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            isListening
              ? t('listening')
              : 'Ask about crop prices, best mandi, bids, rewards, or equipment...'
          }
          className="input-field flex-1"
        />

        <button type="submit" disabled={sending || !input.trim()} className="btn-primary h-10 px-4">
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">{t('send')}</span>
        </button>
      </form>
    </div>
  );
}
