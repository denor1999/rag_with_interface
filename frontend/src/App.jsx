import { useState, useEffect, useRef } from 'react';
import { fetchModels } from './lib/ollama';
import { saveConversation, loadConversation, getAllConversations, deleteConversation } from './lib/db';
import useVoiceRecorder from './hooks/useVoiceRecorder';
import MessageBubble from './components/MessageBubble';
import './App.css';

function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentChatId, setCurrentChatId] = useState(Date.now().toString());
  const [historyList, setHistoryList] = useState([]);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('theme') !== 'light');

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const abortControllerRef = useRef(null);

  const { isRecording, audioBlob, startRecording, stopRecording, clearAudio } = useVoiceRecorder();
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);

  const [models, setModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState('llama3.2:3b');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const refreshHistoryList = async () => {
    const list = await getAllConversations();
    setHistoryList(list);
  };

  useEffect(() => {
    fetchModels().then(models => {
      setModels(models);
      if (models.length > 0 && !selectedModel) setSelectedModel(models[0].name);
    }).catch(console.error);

    const loadHistory = async () => {
      try {
        const list = await getAllConversations();
        setHistoryList(list);
      } catch (error) {
        console.error("Ошибка при загрузке истории:", error);
      }
    };

    loadHistory();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 150) + 'px';
    }
  }, [input]);

  const handleSend = async () => {
    if ((!input.trim() && !selectedImage) || isStreaming) return;

    abortControllerRef.current = new AbortController();
    const isVision = !!selectedImage;

    const userMsg = {
      role: 'user',
      content: input || "Что изображено на картинке?",
      image: selectedImage ? selectedImage.previewUrl : null
    };
    const newMessages = [...messages, userMsg];

    setMessages([...newMessages, { role: 'assistant', content: isVision ? 'Анализирую...' : 'Думаю...' }]);
    setInput('');
    setIsStreaming(true);

    try {
      const endpoint = isVision
        ? 'http://127.0.0.1:8000/api/vision'
        : 'http://127.0.0.1:8000/api/rag';

      const body = isVision
        ? { query: userMsg.content, image_base64: selectedImage.base64 }
        : { query: input, k: 5, model: selectedModel };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: abortControllerRef.current.signal,
      });

      if (!res.ok) throw new Error('Ошибка сети при запросе к бэкенду');

      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setMessages(prev => {
        const updated = [...prev];
        updated[updated.length - 1] = { role: 'assistant', content: data.answer };
        return updated;
      });

      const finalMessages = [...newMessages, { role: 'assistant', content: data.answer }];
      await saveConversation(currentChatId, finalMessages);
      refreshHistoryList();

      setSelectedImage(null);

    } catch (error) {
      if (error.name === 'AbortError') {
        setMessages(prev => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: 'assistant', content: '⏹ Генерация остановлена пользователем.' };
          return updated;
        });
      } else {
        console.error(error);
        setMessages(prev => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: 'assistant', content: `Ошибка: ${error.message}` };
          return updated;
        });
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const loadChat = async (id) => {
    const chat = await loadConversation(id);
    if (chat) {
      setMessages(chat.messages);
      setCurrentChatId(id);
      setSelectedImage(null);
    }
  };

  const handleDeleteChat = async (e, id) => {
    e.stopPropagation();
    if (window.confirm('Вы уверены, что хотите удалить этот чат?')) {
      await deleteConversation(id);
      if (id === currentChatId) newChat();
      refreshHistoryList();
    }
  };

  const newChat = () => {
    setMessages([]);
    setCurrentChatId(Date.now().toString());
    setSelectedImage(null);
  };

  useEffect(() => {
    if (!audioBlob) return;

    const sendToWhisper = async () => {
      setIsTranscribing(true);
      const formData = new FormData();
      formData.append('file', audioBlob, 'recording.webm');
      formData.append('model', 'Systran/faster-whisper-small');
      formData.append('prompt', 'Gradle, JUnit, TestNG, Selenium, Selenide, Allure, Jenkins, GitHub Actions, Jira, Docker, Kubernetes.');

      try {
        const res = await fetch('http://localhost:8001/v1/audio/transcriptions', {
          method: 'POST',
          body: formData,
        });
        if (!res.ok) throw new Error('Ошибка распознавания');
        const data = await res.json();
        if (data.text) setInput(prev => prev + (prev ? ' ' : '') + data.text);
      } catch (error) {
        console.error(error);
        alert('Не удалось распознать речь. Проверьте, запущен ли Whisper.');
      } finally {
        setIsTranscribing(false);
        clearAudio();
      }
    };

    sendToWhisper();
  }, [audioBlob, clearAudio]);

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setSelectedImage({
        file,
        base64: reader.result.split(',')[1],
        previewUrl: reader.result,
      });
    };
    reader.readAsDataURL(file);
  };

  const groupChatsByDate = (chats) => {
    const groups = { today: [], yesterday: [], week: [], older: [] };
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    chats.forEach(chat => {
      const chatDate = new Date(Number(chat.id));
      chatDate.setHours(0, 0, 0, 0);
      const diffDays = Math.floor((now - chatDate) / (1000 * 60 * 60 * 24));

      if (diffDays === 0) groups.today.push(chat);
      else if (diffDays === 1) groups.yesterday.push(chat);
      else if (diffDays <= 7) groups.week.push(chat);
      else groups.older.push(chat);
    });
    return groups;
  };

  const groupedHistory = groupChatsByDate(historyList);

  const renderHistoryGroup = (title, chats) => {
    if (chats.length === 0) return null;
    return (
      <div className="mb-4">
        <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
          {title}
        </p>
        {chats.map(chat => (
          <div
            key={chat.id}
            onClick={() => loadChat(chat.id)}
            className={`group flex items-center justify-between w-full px-3 py-2 rounded-lg text-sm transition-all cursor-pointer ${
              chat.id === currentChatId
                ? 'bg-gray-200 dark:bg-[#2a2a2d] text-gray-900 dark:text-white font-medium'
                : 'hover:bg-gray-100 dark:hover:bg-[#2a2a2d]/50 text-gray-600 dark:text-gray-400'
            }`}
          >
            <span className="truncate pr-2">
              {chat.messages[0]?.content.slice(0, 24) || 'Новый чат'}...
            </span>
            <button
              onClick={(e) => handleDeleteChat(e, chat.id)}
              className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded transition-all shrink-0"
              title="Удалить чат"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="p-3">
          <button onClick={newChat} className="sidebar-new-chat-btn">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Новый чат
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-2 custom-scrollbar">
          {renderHistoryGroup('Сегодня', groupedHistory.today)}
          {renderHistoryGroup('Вчера', groupedHistory.yesterday)}
          {renderHistoryGroup('На этой неделе', groupedHistory.week)}
          {renderHistoryGroup('Ранее', groupedHistory.older)}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="header">
          <div className="flex items-center gap-3">
            <select
              value={selectedModel}
              onChange={e => setSelectedModel(e.target.value)}
              className="header-model-select"
            >
              {models.length > 0 ? (
                models.map(m => (
                  <option key={m.name} value={m.name}>{m.name}</option>
                ))
              ) : (
                <option value="llama3.2:3b">llama3.2:3b</option>
              )}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-[#2a2a2d] transition-colors text-gray-500"
            >
              {darkMode ? '☀️' : '🌙'}
            </button>
          </div>
        </header>

        <div className="chat-area custom-scrollbar">
          <div className="chat-messages-container max-w-3xl mx-auto">
            {messages.map((msg, idx) => (
              <MessageBubble key={idx} msg={msg} />
            ))}

            {isStreaming && messages[messages.length - 1]?.content === '' && (
              <div className="flex gap-3 justify-start animate-fade-in-up">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white text-sm font-bold shrink-0 shadow-sm">AI</div>
                <div className="bg-white dark:bg-[#1e1e20] border border-gray-200 dark:border-gray-800 px-5 py-4 rounded-2xl rounded-bl-sm flex gap-1.5 items-center shadow-sm">
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {selectedImage && (
          <div className="max-w-3xl mx-auto w-full px-4 mb-2">
            <div className="p-2 bg-gray-100 dark:bg-[#1a1a1d] rounded-lg flex items-center justify-between border border-gray-300 dark:border-gray-700">
              <div className="flex items-center gap-3">
                <img src={selectedImage.previewUrl} alt="Preview" className="h-12 w-12 object-cover rounded" />
                <span className="text-sm text-gray-600 dark:text-gray-300">Изображение прикреплено</span>
              </div>
              <button
                onClick={() => setSelectedImage(null)}
                className="text-red-500 hover:text-red-700 text-sm font-medium px-2"
              >
                Удалить
              </button>
            </div>
          </div>
        )}

        <div className="input-container">
          <div className="input-box max-w-3xl mx-auto">
            <label className="cursor-pointer shrink-0 w-9 h-9 mb-1 rounded-xl flex items-center justify-center transition-all hover:bg-gray-100 dark:hover:bg-[#2a2a2d] text-gray-500">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="m18.375 12.739-7.693 7.693a4.5 4.5 0 0 1-6.364-6.364l10.94-10.94A3 3 0 1 1 19.5 7.372L8.552 18.32m.009-.01-.01.01m5.699-9.941-7.81 7.81a1.5 1.5 0 0 0 2.112 2.13" />
              </svg>
              <input type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
            </label>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Напишите сообщение..."
              className="input-textarea"
              disabled={isStreaming}
            />

            <button
              type="button"
              onClick={isRecording ? stopRecording : startRecording}
              disabled={isTranscribing}
              className={`shrink-0 w-9 h-9 mb-1 rounded-xl flex items-center justify-center transition-all active:scale-95 shadow-sm border ${
                isRecording
                  ? 'bg-red-500 text-white border-red-600 animate-pulse'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50 dark:bg-[#2a2a2d] dark:text-gray-200 dark:border-gray-700 dark:hover:bg-[#3a3a3d]'
              }`}
              title={isRecording ? "Остановить запись" : "Голосовой ввод"}
            >
              {isTranscribing ? (
                <span className="w-4 h-4 border-2 border-gray-500 border-t-transparent rounded-full animate-spin"></span>
              ) : isRecording ? (
                <span className="w-3 h-3 bg-white rounded-sm"></span>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
                  <path d="M19 10v1a7 7 0 0 1-14 0v-1a1 1 0 1 1 2 0v1a5 5 0 0 0 10 0v-1a1 1 0 1 1 2 0zM12 18a1 1 0 0 1 1 1v2a1 1 0 1 1-2 0v-2a1 1 0 0 1 1-1z" />
                </svg>
              )}
            </button>

            <button
              onClick={isStreaming ? handleStopGeneration : handleSend}
              disabled={!isStreaming && !input.trim() && !selectedImage}
              className={`shrink-0 w-9 h-9 mb-1 rounded-xl flex items-center justify-center transition-all active:scale-95 shadow-sm border disabled:opacity-50 disabled:cursor-not-allowed ${
                isStreaming
                  ? 'bg-red-500 hover:bg-red-600 text-white border-red-600'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50 dark:bg-[#2a2a2d] dark:text-gray-200 dark:border-gray-700 dark:hover:bg-[#3a3a3d]'
              }`}
            >
              {isStreaming ? (
                <span className="w-3 h-3 bg-white rounded-sm"></span>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                  <path d="M3.478 2.404a.75.75 0 0 0-.926.941l2.432 7.905H13.5a.75.75 0 0 1 0 1.5H4.984l-2.432 7.905a.75.75 0 0 0 .926.94 60.519 60.519 0 0 0 18.445-8.986.75.75 0 0 0 0-1.218A60.517 60.517 0 0 0 3.478 2.404Z" />
                </svg>
              )}
            </button>
          </div>
        </div>
        <p className="input-disclaimer">
          Ollama может допускать ошибки. Проверяйте важную информацию.
        </p>
      </div>
    </div>
  );
}

export default App;