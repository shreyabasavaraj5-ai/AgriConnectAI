import { useCallback, useEffect, useRef, useState } from 'react';

export function useSpeech(speechLocale = 'en-IN') {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [sttSupported, setSttSupported] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    setSttSupported(Boolean(SpeechRecognition));
    setTtsSupported('speechSynthesis' in window);
    return () => {
      try {
        if (recognitionRef.current) recognitionRef.current.stop();
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  const startListening = useCallback(
    (onTranscript, onError) => {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        if (onError) onError('Voice input is not supported in this browser. Please type your message.');
        return;
      }

      try {
        if (recognitionRef.current) {
          recognitionRef.current.stop();
        }
        const recognition = new SpeechRecognition();
        recognition.lang = speechLocale || 'en-IN';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => setIsListening(true);
        recognition.onend = () => setIsListening(false);
        recognition.onerror = (event) => {
          setIsListening(false);
          if (onError) onError(`Voice recognition error: ${event.error}. Please use text input.`);
        };
        recognition.onresult = (event) => {
          const transcript = event.results?.[0]?.[0]?.transcript;
          if (transcript && onTranscript) {
            onTranscript(transcript);
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        setIsListening(false);
        if (onError) onError('Could not start microphone. Please check browser permissions.');
      }
    },
    [speechLocale]
  );

  const stopListening = useCallback(() => {
    try {
      if (recognitionRef.current) recognitionRef.current.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
  }, []);

  const speak = useCallback(
    (text) => {
      if (!('speechSynthesis' in window) || !text) return false;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = speechLocale || 'en-IN';
        utterance.rate = 0.98;
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
        return true;
      } catch {
        setIsSpeaking(false);
        return false;
      }
    },
    [speechLocale]
  );

  const stopSpeaking = useCallback(() => {
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    setIsSpeaking(false);
  }, []);

  return {
    sttSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}
