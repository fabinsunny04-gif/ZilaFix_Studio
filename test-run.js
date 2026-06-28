import { execSync } from 'child_process';
try {
  console.log('Building...');
  execSync('npx vite build && npx esbuild server/index.js --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs', { stdio: 'inherit' });
  console.log('Running...');
  // Run with a timeout to see if it binds and stays alive, or crashes immediately
  execSync('node dist/server.cjs', { stdio: 'inherit', timeout: 5000 });
} catch (e) {
  console.log('Error:', e.message);
}
