import fetch from 'node-fetch'; // if it's available, otherwise we use http
import http from 'http';

http.get('http://localhost:3000/api/health', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log('Health:', data));
});

const options = {
  hostname: 'localhost',
  port: 3000,
  path: '/api/admin/issue/bWQsVTVJzYBo0SI74Zjo',
  method: 'DELETE'
};

const req = http.request(options, res => {
  let data = '';
  res.on('data', d => data += d);
  res.on('end', () => console.log('Delete Response:', res.statusCode, data));
});
req.on('error', error => console.error(error));
req.end();
