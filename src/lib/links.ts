// Public pages and the support address.
import { Alert, Linking } from 'react-native';

export const SUPPORT_EMAIL = 'support@govybe.fit';
export const LINKS = { privacy: 'https://govybe.fit/privacy', terms: 'https://govybe.fit/terms' };

export const openLink = (url: string) =>
  Linking.openURL(url).catch(() => Alert.alert('Could not open', url.startsWith('mailto:') ? `Email us at ${SUPPORT_EMAIL}` : url));

export const emailSupport = (subject: string, body = '') =>
  openLink(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);

/** Google Play: people must be able to report harmful AI answers from inside the app. */
export const reportAiReply = (text: string) =>
  Alert.alert('Report this answer?', 'This opens an email to the VYBE team with the answer in it. Nothing is sent until you press send.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Report', onPress: () => emailSupport('Report an AI answer', `What is wrong with it?\n\n\n--- Mr. Vyb's answer ---\n${text.slice(0, 1500)}`) },
  ]);
