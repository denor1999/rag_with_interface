import { useState, useEffect } from 'react';

export default function useSpeechSynthesis() {
  const [isSpeaking, setIsSpeaking] = useState(false);

  const speak = (text) => {
    // Если браузер не поддерживает синтез речи, выходим
    if (!('speechSynthesis' in window)) {
      alert('Ваш браузер не поддерживает озвучку текста.');
      return;
    }

    // Отменяем предыдущую озвучку, если она была
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    // Настройки голоса
    utterance.lang = 'ru-RU'; // Русский язык
    utterance.rate = 1.0;     // Скорость (0.1 - 10)
    utterance.pitch = 1.0;    // Тон

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const stop = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  // Останавливаем речь при размонтировании компонента
  useEffect(() => {
    return () => window.speechSynthesis.cancel();
  }, []);

  return { speak, stop, isSpeaking };
}