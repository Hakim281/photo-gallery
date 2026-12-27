import {mkdir, readdir, readFile, rename, rm, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';

// Local development stand-in for Netlify Blobs. Never used in production.
export function createFileStore(root) {
  const file = key => path.join(root, encodeURIComponent(key));
  const missing = error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  };
  async function write(key, data) {
    await mkdir(root, {recursive: true});
    const temporary = path.join(root, `.${randomUUID()}.tmp`);
    await writeFile(temporary, data);
    await rename(temporary, file(key));
  }
  return {
    getJSON: async key => {
      const data = await readFile(file(key), 'utf8').catch(missing);
      return data === null ? null : JSON.parse(data);
    },
    setJSON: (key, value) => write(key, JSON.stringify(value)),
    getBytes: key => readFile(file(key)).catch(missing),
    setBytes: write,
    delete: key => rm(file(key), {force: true}),
    list: async prefix => {
      const names = (await readdir(root).catch(missing)) || [];
      return names.filter(name => !name.startsWith('.')).map(decodeURIComponent).filter(key => key.startsWith(prefix));
    }
  };
}
