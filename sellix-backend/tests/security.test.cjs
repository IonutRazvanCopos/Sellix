const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
process.env.JWT_SECRET = 'test-secret-only-not-for-production';
const prisma = require('../dist/src/config/prisma').default;
const messages = require('../dist/src/routes/messages').default;
const { verifyToken, readToken } = require('../dist/src/middlewares/authMiddleware');
const { isAdmin } = require('../dist/src/middlewares/isAdmin');
const { imageExtension } = require('../dist/src/helpers/imageUploads');

let server, origin;
const token = (id, role = 'USER', options = { expiresIn: '10m' }) =>
  jwt.sign({ userId: id, email: 'test@example.test', role }, process.env.JWT_SECRET, options);
const request = (path, credentials, body) => fetch(origin + path, {
  method: body === undefined ? 'GET' : 'POST',
  headers: { ...(credentials ? { Authorization: 'Bearer ' + credentials } : {}), 'Content-Type': 'application/json' },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
before(async () => {
  // Mock Prisma delegates: no connection to real data or production credentials.
  prisma.user.findUnique = async ({ where }) => ({ id: where.id, email: 'test@example.test', role: 'USER' });
  prisma.conversation.findMany = async ({ where }) => {
    assert.equal(where.participants.some.id, 12);
    return [];
  };
  prisma.listing.findUnique = async () => ({ userId: 99, approved: true, visible: true });
  const app = express();
  app.use(express.json());
  app.use('/messages', messages);
  app.get('/admin', verifyToken, isAdmin, (_req, res) => res.sendStatus(200));
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  origin = 'http://127.0.0.1:' + server.address().port;
});
after(async () => { if (server) await new Promise(resolve => server.close(resolve)); });

test('private messages deny anonymous reads and sends', async () => {
  assert.equal((await request('/messages/12')).status, 401);
  assert.equal((await request('/messages/send', null, { content: 'hello' })).status, 401);
});
test('private messages reject another user id', async () => {
  assert.equal((await request('/messages/99', token(12))).status, 403);
});
test('authenticated user can retrieve own conversations', async () => {
  const response = await request('/messages/12', token(12));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), []);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});
test('spoofing sender and messaging an unrelated listing are rejected', async () => {
  const base = { receiverId: 13, listingId: 1, content: 'hello' };
  assert.equal((await request('/messages/send', token(12), { ...base, senderId: 99 })).status, 403);
  assert.equal((await request('/messages/send', token(12), base)).status, 404);
});
test('administrative privileges are verified against database, not token claim', async () => {
  assert.equal((await request('/admin', token(12, 'ADMIN'))).status, 403);
});
test('expired or invalid tokens are rejected', () => {
  assert.throws(() => readToken(token(12, 'USER', { expiresIn: -1 })));
  assert.throws(() => readToken('not-a-token'));
});
test('upload checks reject executable masquerading as an image and SVG', () => {
  assert.equal(imageExtension({ size: 12, data: Buffer.from('<script>'), mimetype: 'image/png' }), null);
  assert.equal(imageExtension({ size: 12, data: Buffer.from('<svg>'), mimetype: 'image/svg+xml' }), null);
  assert.equal(imageExtension({ size: 8, data: Buffer.from([137,80,78,71,13,10,26,10]), mimetype: 'image/png' }), 'png');
});
