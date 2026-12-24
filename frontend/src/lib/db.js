import { openDB } from 'idb';

const DB_NAME = 'ollama-chat-db';
const STORE_NAME = 'conversations';

export async function getDB() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
}

export async function saveConversation(id, messages) {
  const db = await getDB();
  await db.put(STORE_NAME, { id, messages, updatedAt: Date.now() }, id);
}

export async function deleteConversation(id) {
  const db = await getDB();
  await db.delete(STORE_NAME, id);
}

export async function loadConversation(id) {
  const db = await getDB();
  return db.get(STORE_NAME, id);
}

export async function getAllConversations() {
  const db = await getDB();
  const keys = await db.getAllKeys(STORE_NAME);
  const all = await Promise.all(keys.map(k => db.get(STORE_NAME, k)));
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}