import type { Told } from '../../src/node.ts';

/** Whose reading the film uses: 'clone' is voice/clone, the learned voice; 'takes' is what was recorded in voice/. Lines without one use the draft. */
export const reader: 'clone' | 'takes' = 'clone';
/** One line to a shot. Every fact belongs in SOURCES.md. */
export const lines: Told[] = [
  { name: 'mo', text: 'Ly trà sữa 50{năm mươi} nghìn này, chủ quán chỉ giữ lại chừng 10{mười} nghìn.' },
  { name: 'chia', text: 'Phần còn lại đi đâu? Mình thử chia ly này ra, theo số của người trong nghề.' },
  { name: 'banh-mi', text: 'Giống như chia một ổ bánh mì cho cả nhà. Tới lượt người làm bánh, chỉ còn mẩu cuối.' },
  { name: 'nguyen-lieu', text: 'Miếng to nhất là nguyên liệu: trà, sữa, đường, trân châu, đá. Chừng 14{mười bốn} nghìn, gần một phần ba ly.' },
  { name: 'ly', text: 'Cái ly, cái nắp, ống hút, thêm gần 2{hai} nghìn nữa.' },
  { name: 'mat-bang', text: 'Kế tới là tiền mặt bằng. Người trong nghề khuyên giữ dưới một phần năm doanh thu, tức chừng 8{tám} đến 10{mười} nghìn mỗi ly.' },
  { name: 'nguoi-pha', text: 'Rồi tới người pha. Lương tối thiểu ở thành phố lớn đã hơn 25{hai mươi lăm} nghìn một giờ. Chia ra, mỗi ly gánh chừng 7{bảy} nghìn tiền công.' },
  { name: 'dien', text: 'Điện, nước, máy móc hao mòn, ly làm hư phải đổ đi. Thêm chừng 6{sáu} nghìn rưỡi.' },
  { name: 'thue', text: 'Quán bán trên 1{một} tỷ một năm thì đóng thuế, cỡ 4{bốn} phần trăm. Chừng 2{hai} nghìn một ly.' },
  { name: 'con-lai', text: 'Cộng hết lại, chủ quán còn chừng 10{mười} nghìn. Một phần năm cái ly.' },
  { name: 'app', text: 'Nhưng chuyện hay nhất, là khi bạn đặt đúng ly đó qua app.' },
  { name: 'hoa-hong', text: 'App thường lấy của quán chừng một phần tư mỗi đơn. Với ly này, là mất 12{mười hai} nghìn rưỡi.' },
  { name: 'khuyen-mai', text: 'Rồi tiền mã giảm giá, tiền được hiện lên đầu trang, có thể ăn thêm 10{mười} tới 20{hai mươi} phần trăm nữa.' },
  { name: 'lo', text: 'Tính đủ như ly mua tại quán, ly này lỗ. Có chủ quán ở Hà Nội đã tắt hết app, vì càng bán càng lỗ.' },
  { name: 'tang-gia', text: 'Nên mới có chuyện món 55{năm mươi lăm} nghìn ở quán, lên app thành 75{bảy mươi lăm} nghìn.' },
  { name: 'gia-re', text: 'Còn phía bên kia, ly 7{bảy} nghìn đang mọc khắp phố. Mỗi ly chỉ lời 1{một}, 2{hai} nghìn, sống nhờ bán thật nhiều.' },
  { name: 'dong-cua', text: 'Vậy mà đầu năm nay, một chuỗi giá rẻ báo đã đóng hơn 400{bốn trăm} tiệm, phần lớn ở Indonesia{in đô nê xi a} và Việt Nam.' },
  { name: 'khoan', text: 'Nhưng khoan. Đây là số ước tính cho một quán nhỏ ở thành phố. Quán đông khách, hay chủ tự đứng pha, sẽ khác nhiều.' },
  { name: 'ket', text: 'Ly trà sữa không đắt vì trà sữa. Nó đắt vì bao nhiêu người đứng quanh nó. Còn bạn, mua tại quán, hay đặt qua app?' },
];
