import { message } from 'antd';
import { PDA_MSG } from './pda-messages';

export {
  PDA_MSG,
  isClaimConflictMessage,
  isDuplicatePickMessage,
  normalizeClaimMessage,
} from './pda-messages';

const SCAN_TOAST_KEY = 'pda-pick-feedback';

export const pdaFeedback = {
  success(text: string) {
    message.success({ content: text, key: SCAN_TOAST_KEY });
  },
  warn(text: string) {
    message.warning({ content: text, key: SCAN_TOAST_KEY, duration: 4 });
  },
  error(text: string) {
    message.error({ content: text, key: SCAN_TOAST_KEY });
  },
  info(text: string) {
    message.info({ content: text, key: SCAN_TOAST_KEY });
  },
};
