import http from 'http';

const data = new URLSearchParams({
  From: 'whatsapp:+1234567890',
  Body: 'Hello'
}).toString();

const options = {
  hostname: 'localhost',
  port: 3000,
  path: '/api/whatsapp',
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Content-Length': data.length
  }
};

const req = http.request(options, (res) => {
  console.log(`STATUS: ${res.statusCode}`);
  res.on('data', (chunk) => {
    console.log(`BODY: ${chunk}`);
  });
});

req.on('error', (e) => {
  console.error(`problem with request: ${e.message}`);
});

req.write(data);
req.end();
