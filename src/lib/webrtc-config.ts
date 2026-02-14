
/**
 * Configuración estándar para conexiones WebRTC.
 * Incluye servidores STUN gratuitos de Google para facilitar la conexión P2P
 * a través de firewalls y NAT en entornos públicos.
 */
export const rtcConfig: RTCConfiguration = {
  iceServers: [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun2.l.google.com:19302',
        'stun:stun3.l.google.com:19302',
        'stun:stun4.l.google.com:19302',
      ],
    },
  ],
  iceCandidatePoolSize: 10,
};
