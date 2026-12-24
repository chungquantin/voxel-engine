import type { Told } from '../../src/node.ts';

/** Whose reading the film uses: 'clone' is voice/clone, the learned voice; 'takes' is what was recorded in voice/. Lines without one use the draft. */
export const reader: 'clone' | 'takes' = 'clone';
/** One line to a shot. `SpaceX{xờ pây ích}` shows the first and says the second. Every fact belongs in SOURCES.md. */
export const lines: Told[] = [
  { name: 'mo', text: 'Câu đầu cho thấy ngay chuyện lạ nhất.' },
  { name: 'giai-thich', text: 'Rồi ví nó với một việc ai cũng từng làm. Như đi giao một đơn hàng.' },
  { name: 'ket', text: 'Và kết bằng một câu hỏi. Còn bạn thì sao?' },
];
