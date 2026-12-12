'use strict';

const https = require('https');
const { URL } = require('url');
const config = require('../config/config');

let cachedToken = null;
let warnedMissingSecret = false;

// Env wins over config so production can set the secret without editing this file.
// The client id must be the same PayPal app as the button on the registration page.
function paypalCredentials() {
  const paypal = config.paypal || {};
  const clientId = process.env.PAYPAL_CLIENT_ID || paypal.clientId || '';
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET || paypal.clientSecret || '';
  const apiBase = String(process.env.PAYPAL_API_BASE || paypal.apiBase || '').replace(/\/$/, '');
  return {
    clientId: clientId,
    clientSecret: clientSecret,
    apiBase: apiBase,
    configured: !!(clientId && clientSecret && apiBase),
  };
}

function warnIfPaypalNotConfigured() {
  if (paypalCredentials().configured || warnedMissingSecret) {
    return;
  }
  warnedMissingSecret = true;
  console.warn('PAYPAL_CLIENT_SECRET is not set. Checkout cannot capture a payment until the server has the secret for the website PayPal app.');
}

function paypalRequest(method, path, headers, body) {
  const credentials = paypalCredentials();
  const url = new URL(path, credentials.apiBase);
  const payload = body == null ? null : body;
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: url.hostname,
      path: url.pathname + url.search,
      method: method,
      headers: Object.assign({}, headers, payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let parsed = {};
        if (text) {
          try {
            parsed = JSON.parse(text);
          } catch (error) {
            parsed = { message: text.slice(0, 500) };
          }
        }
        resolve({ statusCode: res.statusCode, body: parsed });
      });
    });
    req.on('error', reject);
    if (payload) {
      req.write(payload);
    }
    req.end();
  });
}

async function accessToken() {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now) {
    return cachedToken.token;
  }
  const credentials = paypalCredentials();
  const basic = Buffer.from(credentials.clientId + ':' + credentials.clientSecret).toString('base64');
  const result = await paypalRequest('POST', '/v1/oauth2/token', {
    Accept: 'application/json',
    Authorization: 'Basic ' + basic,
    'Content-Type': 'application/x-www-form-urlencoded',
  }, 'grant_type=client_credentials');
  if (result.statusCode < 200 || result.statusCode >= 300 || !result.body.access_token) {
    const error = new Error('PayPal auth failed');
    error.paypal = result.body;
    throw error;
  }
  const expiresIn = Number(result.body.expires_in) || 0;
  cachedToken = {
    token: result.body.access_token,
    expiresAt: now + Math.max(0, expiresIn - 60) * 1000,
  };
  return cachedToken.token;
}

async function paypalJson(method, path, body) {
  const token = await accessToken();
  return paypalRequest(method, path, {
    Accept: 'application/json',
    Authorization: 'Bearer ' + token,
    'Content-Type': 'application/json',
  }, body == null ? null : JSON.stringify(body));
}

function createPaypalOrder(order) {
  return paypalJson('POST', '/v2/checkout/orders', order);
}

function capturePaypalOrder(orderId) {
  return paypalJson('POST', '/v2/checkout/orders/' + encodeURIComponent(orderId) + '/capture', {});
}

function getPaypalOrder(orderId) {
  return paypalJson('GET', '/v2/checkout/orders/' + encodeURIComponent(orderId), null);
}

module.exports = {
  paypalCredentials,
  warnIfPaypalNotConfigured,
  createPaypalOrder,
  capturePaypalOrder,
  getPaypalOrder,
};
