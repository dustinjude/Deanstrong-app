import { Linking, Share } from 'react-native';
import { SHOP_CONFIG } from '../theme/tokens';

/**
 * How a message left the app:
 * - 'email': the rider's email app opened with the message filled in. They still have to
 *   press Send there, so the app never claims the shop received it.
 * - 'shared': no email app took it, so the system share sheet was used instead.
 * - 'cancelled': the rider closed the share sheet.
 * - 'failed': nothing could take the message.
 */
export type HandOffResult = 'email' | 'shared' | 'cancelled' | 'failed';

export function shopMailtoUrl(subject: string, body: string): string {
  return `mailto:${SHOP_CONFIG.supportEmail}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}

/**
 * Opens the rider's email app with a message to the shop. The app has no server yet, so
 * this is the only way a form reaches Winter Park. If no email app can open it, falls back
 * to the share sheet so the rider can text it or copy it.
 */
export async function emailShop(subject: string, body: string): Promise<HandOffResult> {
  try {
    await Linking.openURL(shopMailtoUrl(subject, body));
    return 'email';
  } catch {
    // No email app (or mail is restricted on this phone): offer the share sheet instead.
  }
  try {
    const res = await Share.share(
      {
        title: subject,
        message: `To: ${SHOP_CONFIG.supportEmail}\n\n${body}`,
      },
      { subject, dialogTitle: 'Send to Dean Strong' }
    );
    return res.action === Share.dismissedAction ? 'cancelled' : 'shared';
  } catch {
    return 'failed';
  }
}

export function handOffMessage(result: HandOffResult): string {
  switch (result) {
    case 'email':
      return 'Your email app is open with everything filled in. Press Send there so the shop gets it.';
    case 'shared':
      return `Shared. Make sure it reaches ${SHOP_CONFIG.supportEmail} or call ${SHOP_CONFIG.phoneDisplay}.`;
    case 'cancelled':
      return `Not sent. Your copy is saved on this phone; you can send it any time.`;
    default:
      return `Couldn't open email on this phone. Call the shop at ${SHOP_CONFIG.phoneDisplay} or email ${SHOP_CONFIG.supportEmail}.`;
  }
}
