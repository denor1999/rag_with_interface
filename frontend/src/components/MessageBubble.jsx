import { useState } from 'react';
import { createPortal } from 'react-dom';
import useSpeechSynthesis from '../hooks/useSpeechSynthesis';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function MessageBubble({ msg }) {
  const isUser = msg.role === 'user';
  const [copied, setCopied] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState(null);

  const handleCopy = () => {
    navigator.clipboard.writeText(msg.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const { speak, stop, isSpeaking } = useSpeechSynthesis();

  const handleSpeak = () => {
    if (isSpeaking) {
      stop();
    } else {
      const cleanText = msg.content.replace(/[*#`_~]/g, '');
      speak(cleanText);
    }
  };

  return (
    <>
      <div className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'} animate-fade-in-up`}>
        {/* Аватар ИИ */}
        {!isUser && (
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white text-sm font-bold shrink-0 shadow-sm mt-1">
            AI
          </div>
        )}

        {/* Пузырь сообщения */}
        <div
          className={`relative group max-w-[80%] px-5 py-3.5 rounded-2xl text-[15px] leading-relaxed shadow-sm transition-colors duration-200 ${
            isUser
              ? 'bg-blue-600 dark:bg-blue-700 text-white rounded-br-sm'
              : 'bg-white dark:bg-[#1e1e20] border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-gray-100 rounded-bl-sm'
          }`}
        >
          {/* Кнопки для ИИ */}
          {!isUser && (
            <div className="flex flex-col gap-2 absolute -right-10 top-2">
              <button
                onClick={handleCopy}
                className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-gray-100 dark:hover:bg-[#2a2a2d] text-gray-400 transition-all"
                title="Скопировать"
              >
                {copied ? '✅' : '📋'}
              </button>

              <button
                onClick={handleSpeak}
                className={`p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all ${
                  isSpeaking
                    ? 'text-red-500 bg-red-50 dark:bg-red-900/30 opacity-100'
                    : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-[#2a2a2d]'
                }`}
                title={isSpeaking ? "Остановить озвучку" : "Озвучить ответ"}
              >
                {isSpeaking ? (
                  <span className="w-4 h-4 bg-current rounded-sm inline-block"></span>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
                  </svg>
                )}
              </button>
            </div>
          )}

          {isUser ? (
            <div className="flex flex-col gap-2">
              {msg.image && (
                <button
                  onClick={() => setFullscreenImage(msg.image)}
                  className="cursor-zoom-in focus:outline-none"
                >
                  <img
                    src={msg.image}
                    alt="Uploaded"
                    className="max-w-full h-auto rounded-lg max-h-64 object-contain hover:opacity-90 transition-opacity"
                  />
                </button>
              )}
              <div className="whitespace-pre-wrap">{msg.content}</div>
            </div>
          ) : (
            <div className="prose prose-sm dark:prose-invert max-w-none prose-p:leading-relaxed prose-pre:bg-gray-900 prose-pre:text-gray-100 text-inherit">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {msg.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {isUser && (
          <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-bold shrink-0 shadow-sm mt-1">
            Я
          </div>
        )}
      </div>

      {/* ЛАЙТБОКС ЧЕРЕЗ ПОРТАЛ */}
      {fullscreenImage && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 backdrop-blur-sm p-8"
          onClick={() => setFullscreenImage(null)}
        >
          <img
            src={fullscreenImage}
            alt="Fullscreen"
            className="max-w-full max-h-full object-contain rounded-md shadow-2xl cursor-zoom-out"
          />
          <button
            className="absolute top-6 right-6 text-white/70 hover:text-white bg-white/10 hover:bg-white/20 rounded-full p-2 transition-all"
            onClick={(e) => { e.stopPropagation(); setFullscreenImage(null); }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>,
        document.body
      )}
    </>
  );
}