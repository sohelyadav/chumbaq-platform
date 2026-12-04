const FIXED: Record<string, string> = {
  ios: 'iOS',
  android: 'Android',
  web: 'Web',
  sms: 'SMS',
  whatsapp: 'WhatsApp',
  fcm: 'FCM',
  apns: 'APNs',
  utm: 'UTM',
  api: 'API',
  url: 'URL',
  ctr: 'CTR',
};

/** "social_media" -> "Social media"; platform and protocol names keep their own spelling. */
export function humanise(value: string): string {
  const words = value.split(/[_\s]+/).filter(Boolean);
  return words
    .map((w, i) => (Object.prototype.hasOwnProperty.call(FIXED, w.toLowerCase()) ? FIXED[w.toLowerCase()] : i === 0 ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()))
    .join(' ');
}
