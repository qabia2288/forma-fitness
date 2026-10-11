export async function shareSummary(message: string): Promise<string | null> {
  if (navigator.share) {
    try { await navigator.share({ title: 'Моя тренировка в Forma', text: message }); return null; }
    catch (e) { if (e instanceof Error && e.name === 'AbortError') return null; }
  }
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(message);
    return 'Итог скопирован. Можно вставить его в сообщение.';
  }
  return 'В этом браузере копирование недоступно. Выдели текст итогов ниже и скопируй его вручную.';
}
