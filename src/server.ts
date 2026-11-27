import app, { preview } from './app.js';
import { config } from './config/env.js';

if (preview) await (await import('./config/seedPreview.js')).seedPreview();

const PORT = config.port;

const onListening = () => {
  console.log(`AutoService running on http://localhost:${PORT}`);
};
const server = preview ? app.listen(PORT, '127.0.0.1', onListening) : app.listen(PORT, onListening);

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Porta ${PORT} já está sendo utilizada.`);
    console.error('Encerre o servidor anterior e execute novamente: npm run dev');
    process.exit(1);
  }

  console.error('Erro ao iniciar o servidor:', error.message);
  process.exit(1);
});
