'use strict';
// Add the same tag emitted by seo.js without rebuilding/copying 2 GB of assets.
const fs = require('fs');
const { token } = require('./google-site-verification.json');
if (!/^[\w-]{20,100}$/.test(token)) throw new Error('Invalid verification token');
const target = '/www/wwwroot/voidacoustics.ir/index.html';
const stat = fs.statSync(target);
const original = fs.readFileSync(target, 'utf8');
if (!original.includes('https://voidacoustics.ir/') || !/<\/head>/i.test(original)) throw new Error('Unexpected home page');
const tag = `<meta name="google-site-verification" content="${token}">`;
const updated = original.replace(/<meta\b[^>]*name=["']google-site-verification["'][^>]*>/gi, '').replace(/<\/head>/i, `${tag}\n</head>`);
const backup = `/root/void-home-before-google-verification-${Date.now()}.html`;
fs.copyFileSync(target, backup);
const temporary = target + '.google-verification.tmp';
fs.writeFileSync(temporary, updated, { mode: stat.mode & 0o777 });
fs.chownSync(temporary, stat.uid, stat.gid);
fs.renameSync(temporary, target);
console.log('Google verification tag installed; backup:', backup);
