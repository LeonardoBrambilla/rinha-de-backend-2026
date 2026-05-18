// test-ready.ts
import { request } from 'http';

const req = request({
  hostname: 'localhost',
  port: 9999,
  path: '/ready',
  method: 'GET'
}, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log(`Status: ${res.statusCode}`);
    console.log(`Body: ${data}`);
  });
});

req.on('error', (e) => console.error('❌ Erro:', e.message));
req.end();
