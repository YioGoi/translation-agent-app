const { clipboard } = require('electron');

console.log('Current clipboard content:');
console.log('"' + clipboard.readText() + '"');
console.log('Length:', clipboard.readText().length);
