const OLLAMA_BASE = 'http://localhost:11434';

// Получение списка моделей
export async function fetchModels() {
  const res = await fetch(`${OLLAMA_BASE}/api/tags`);
  if (!res.ok) throw new Error('Не удалось загрузить модели');
  const data = await res.json();
  return data.models || [];
}

// Стриминг чата
export async function* streamChat(model, messages) {
  const res = await fetch(`${OLLAMA_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, stream: true }),
  });

  if (!res.ok) throw new Error('Ошибка при запросе к Ollama');

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop(); // оставляем недописанную строку

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const json = JSON.parse(line);
        // В ответе Ollama поле message.content содержит кусочек текста
        if (json.message?.content) {
          yield json.message.content;
        }
        if (json.done) return;
      } catch (e) {
        // Игнорируем неполные JSON-строки
      }
    }
  }
}