import { message } from 'antd';
import { PDA_MSG } from './pda-messages';

export {
  PDA_MSG,
  isClaimConflictMessage,
  isDuplicatePickMessage,
  normalizeClaimMessage,
} from './pda-messages';

export const pdaFeedback = {
  success(text: string) {
    message.success(text);
  },
  warn(text: string) {
    message.warning(text);
  },
  error(text: string) {
    message.error(text);
  },
  info(text: string) {
    message.info(text);
  },
};
