/**
 * Configuración de la rifa.
 * Edita estos valores antes de publicar la página.
 */
window.RIFA_CONFIG = {
  nombre: 'Rifa Koppert',
  premio: 'Premio por definir',
  precioBoleto: '$100 MXN',
  fechaSorteo: '2026-12-15',
  organizador: 'Koppert',
  contacto: '',

  // Rango de folios disponibles (inclusivo).
  folioMin: 1,
  folioMax: 1000,

  // El folio se arma como  PREFIJO-SERIE-NNNN  (ej. KPR-2026-0734).
  prefijo: 'KPR',
  serie: '2026',

  /**
   * URL pública donde queda publicada esta página.
   * Se usa para armar el QR de verificación del boleto cuando la página
   * se abre desde el sistema de archivos (file://). Déjala vacía si la
   * página siempre se sirve por http/https.
   */
  urlBase: '',
};
