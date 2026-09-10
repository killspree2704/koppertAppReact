// La página de la rifa corre en un navegador, no en React Native.
module.exports = {
  env: {
    browser: true,
    es2017: true,
  },
  globals: {
    // Lo aporta vendor/qrcode.js, cargado antes que app.js.
    qrcode: 'readonly',
  },
};
