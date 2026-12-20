// pwa/cliente.js — Une Cliente.html con sus trozos (20-dic-2026). Lo usan pwa/build.js y sim/build.js; en Apps Script
// hace lo mismo include (Main.gs). Cada línea «// @incluir ClienteX» de Cliente.html se cambia por el contenido de
// ClienteX.html: texto tal cual, sin etiquetas, dentro de la única función del cliente (comparten variables y funciones).
'use strict';
const fs = require('fs'), p = require('path');
const RAIZ = p.join(__dirname, '..');

const leer = function (nombre) { return fs.readFileSync(p.join(RAIZ, nombre + '.html'), 'utf8'); };

module.exports = function () {
  const puestos = [];
  const cliente = leer('Cliente').replace(/^ *\/\/ @incluir (\w+)$/gm, function (linea, nombre) {
    puestos.push(nombre);
    return leer(nombre).replace(/\n$/, '');
  });
  // Cada trozo de la carpeta, puesto una vez y solo una
  const trozos = fs.readdirSync(RAIZ).filter(function (f) { return /^Cliente\w+\.html$/.test(f); })
    .map(function (f) { return f.slice(0, -5); });
  if (puestos.slice().sort().join() !== trozos.sort().join()) {
    throw new Error('Los «// @incluir» de Cliente.html (' + puestos.join(', ') + ') no son los trozos que hay (' + trozos.join(', ') + ').');
  }
  return cliente;
};
