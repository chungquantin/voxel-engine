import type { Told } from '../../src/node.ts';

/** Whose reading the film uses: 'clone' is voice/clone, the learned voice; 'takes' is what was recorded in voice/. Lines without one use the draft. */
export const reader: 'clone' | 'takes' = 'clone';
/** One line to a shot. Every fact belongs in SOURCES.md. */
export const lines: Told[] = [
  { name: 'mo', text: 'Bộ RAM{ram} máy tính loại xịn này, giá ngang một chiếc xe tay ga.' },
  { name: 'chu-tiem', text: 'Một chủ tiệm máy tính ở Sài Gòn kể: hai năm, RAM{ram} lên giá ít nhất 5{năm} lần. Mà thanh RAM{ram} thì vẫn y chang.' },
  { name: 'bep', text: 'RAM{ram} giống cái bàn bếp. Bàn càng rộng, nấu càng nhiều món một lúc. Điện thoại, máy tính, cái nào cũng cần.' },
  { name: 'ba-lo', text: 'Mà cả thế giới, gần như chỉ có 3{ba} nhà làm món này: Samsung{sam sung}, SK{ét ca} Hynix{hai nít}, và Micron{mai crôn}.' },
  { name: 'khach', text: 'Rồi một vị khách khổng lồ bước vào. Tên nó là AI{ây ai}.' },
  { name: 'ngon', text: 'Một máy chủ AI{ây ai} loại lớn ngốn hơn 4{bốn} nghìn GB{ghi ga bai|gi ga bai} bộ nhớ. Bằng khoảng 500{năm trăm} chiếc điện thoại cộng lại.' },
  { name: 'bot', text: 'Nó còn đòi một loại RAM{ram} riêng. Làm một phần cho nó, tốn bột bằng 3{ba} phần thường.' },
  { name: 'chon', text: 'Khổ nỗi, khách này trả rất đậm. Nếu bạn là chủ lò, bạn bán cho ai?' },
  { name: 'dong-quay', text: 'Micron{mai crôn} chọn rồi. Cuối năm 2025{hai nghìn không trăm hai mươi lăm}, hãng tuyên bố bỏ luôn quầy bán RAM{ram} cho người dùng thường.' },
  { name: 'lai', text: 'Còn SK{ét ca} Hynix{hai nít}, quý ba vừa rồi, cứ thu 10{mười} đồng thì lời 8{tám} đồng, chưa tính thuế.' },
  { name: 'hoa-don', text: 'Vậy hóa đơn này, ai trả? Có khi là bạn. Hãng IDC{ai đi xi} dự báo, năm 2027{hai nghìn không trăm hai mươi bảy}, điện thoại đắt thêm chừng 16{mười sáu} phần trăm.' },
  { name: 'may-re', text: 'Nặng nhất là máy rẻ. Loại cỡ 5{năm} triệu đổ lại, từ hơn 500{năm trăm} triệu máy, có thể chỉ còn 180{một trăm tám mươi} triệu.' },
  { name: 'nam', text: 'Với người chạy đơn, người học online{on lai}, người gọi video về cho mẹ, cái máy rẻ đó đâu phải đồ chơi.' },
  { name: 'khoan', text: 'Nhưng khoan. Chưa đầy hai tháng, giá sỉ một loại chip nhớ phổ biến đã tụt hơn 17{mười bảy} phần trăm.' },
  { name: 'ke-hang', text: 'Chỉ là ngoài tiệm chưa thấy rẻ. Hàng trên kệ, vẫn là hàng nhập hồi giá cao.' },
  { name: 'cho', text: 'Và không ai chắc khi nào hết. IDC{ai đi xi} nghĩ, sớm nhất cũng phải nửa cuối năm 2028{hai nghìn không trăm hai mươi tám}.' },
  { name: 'ket', text: 'Hỏi AI{ây ai} một câu, nhiều khi miễn phí. Nhưng chỗ nó ngồi, có khi mình đang trả chung. Điện thoại bạn đang xài, còn ráng được mấy năm?' },
];
