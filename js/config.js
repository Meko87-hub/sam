/* Адрес сервера и открытый ключ. Оба не секретны: доступ ограничивают правила в самой базе.
   Секретного ключа здесь быть не должно никогда. */
window.APP_CONFIG = {
  serverUrl: 'https://kumrcgddxoosogkakpkb.supabase.co',
  publicKey: 'sb_publishable_lvk3FmtoXpjdcXdHvL5sKA_ASDrSyBY',
  /* Серверы для звонков. STUN — найти прямой путь; TURN (Metered, приложение sam-tm) — пропустить звонок,
     когда прямой путь закрыт: VPN, мобильный интернет. Порт 443 по TCP и TLS проходит почти любую сеть. */
  ice: [
    { urls: ['stun:stun.relay.metered.ca:80', 'stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
    {
      urls: [
        'turn:global.relay.metered.ca:80',
        'turn:global.relay.metered.ca:80?transport=tcp',
        'turn:global.relay.metered.ca:443',
        'turns:global.relay.metered.ca:443?transport=tcp'
      ],
      username: '5cf8a98fdcaa1c292d2bdcd3',
      credential: 'a0stbEjFJXpiAJr+'
    }
  ]
};
