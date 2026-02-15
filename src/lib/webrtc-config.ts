
/**
 * Configuración de servidores STUN/TURN de alta disponibilidad para WebRTC.
 * Estos servidores permiten que los dispositivos se encuentren a través de NAT y Firewalls.
 */
export const rtcConfig = {
  iceServers: [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun2.l.google.com:19302',
        'stun:stun3.l.google.com:19302',
        'stun:stun4.l.google.com:19302',
        'stun:stun.services.mozilla.com',
        'stun:stun.stunprotocol.org:3478',
        'stun:stun.rixtelecom.se',
        'stun:stun.schlund.de',
        'stun:stun.voxgratia.org',
        'stun:stun.ekiga.net',
        'stun:stun.ideasip.com',
      ],
    },
  ],
  iceCandidatePoolSize: 10,
};
