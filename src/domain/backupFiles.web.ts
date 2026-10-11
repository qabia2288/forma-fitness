import { MAX_BACKUP_BYTES } from './backup';
export async function downloadBackup(raw: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([raw], {type: 'application/json'}));
  const link = document.createElement('a');
  link.href = url; link.download = `Forma-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export function chooseBackup(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json,application/json'; input.style.display = 'none';
    const cleanup = () => input.remove();
    input.oncancel = () => { cleanup(); resolve(null); };
    input.onchange = () => {
      const file = input.files?.[0]; cleanup();
      if (!file) { resolve(null); return; }
      if (file.size > MAX_BACKUP_BYTES) { reject(new Error('Размер копии должен быть не больше 8 МБ.')); return; }
      void file.text().then(resolve, reject);
    };
    document.body.appendChild(input); input.click();
  });
}
