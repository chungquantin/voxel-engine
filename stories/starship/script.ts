import type { Told } from '../../src/node.ts';

/** Whose reading the film uses: 'clone' is voice/clone, made by tools/voice/clone.py; 'takes' is what was recorded in voice/. */
export const reader: 'clone' | 'takes' = 'clone';
/** What is said, one line to a shot. `SpaceX{xờ pây ích}` shows the first and says the second. Facts and where they come from: SOURCES.md. */
export const lines: Told[] = [
  { name: 'chup', text: 'Hai cánh tay thép này vừa chụp một con tàu rơi về từ quỹ đạo.' },
  { name: 'tron-ven', text: 'Ngày 22/12{hai mươi hai tháng mười hai}, SpaceX{xờ pây ích} thành hãng đầu tiên lấy lại được nguyên vẹn một tên lửa bay lên quỹ đạo.' },
  { name: 'vut-xe', text: 'Trước đó, bay một chuyến là phải bỏ ít nhất một phần. Như giao xong một đơn, rồi vứt luôn chiếc xe.' },
  { name: 'cao', text: 'Starship{xờ ta síp} cao 124{một trăm hai mươi bốn} mét, lớn nhất thế giới.' },
  { name: 'dong-co', text: 'Tầng dưới có 33{ba mươi ba} động cơ, tên là Raptor{ráp tơ}.' },
  { name: 'raptor', text: 'Mỗi cái cho toàn bộ ôxy{ô xy} và mêtan{mê tan} chạy qua tua-bin{tua bin} trước, rồi mới đốt, nên không phí giọt nào. Trước Raptor{ráp tơ}, chưa động cơ nào kiểu này từng bay.' },
  { name: 'cach-lam', text: 'Nhưng chuyện hay nhất, là cách họ làm ra nó.' },
  { name: 'thep', text: 'Một: bỏ sợi carbon{các bon}, xài thép không gỉ. Theo Elon{ê lon} Musk{mớt}, một ký carbon{các bon} tốn gần 200{hai trăm} đô. Thép chỉ 3{ba} đô, mà còn chịu nóng giỏi hơn.' },
  { name: 'chan', text: 'Hai: bỏ luôn chân đáp. Chân thì nặng, mà nặng thì chở được ít.' },
  { name: 'hoi', text: 'Vậy đáp bằng gì? Cuối năm 2020{hai không hai mươi}, Musk{mớt} hỏi: sao không lấy cái tháp mà chụp?' },
  { name: 'cai-nhau', text: 'Phần lớn kỹ sư phản đối. Một người tên Harlow{ha lâu} bênh ý đó, thế là được giao làm luôn.' },
  { name: 'bay-thu', text: 'Ba: bay thử, nổ, sửa, rồi bay tiếp. 16{mười sáu} chuyến, 5{năm} chuyến hỏng.' },
  { name: 'tien', text: 'Cách này rất tốn: hơn 15{mười lăm} tỷ đô.' },
  { name: 'tai-nan', text: 'Và người làm cũng trả giá. Năm 2024{hai không hai bốn}, tỷ lệ tai nạn ở xưởng Starbase{xờ ta bây} cao gần gấp 6{sáu} lần trung bình ngành.' },
  { name: 'phong', text: 'Rồi tới chuyến thứ 16{mười sáu}.' },
  { name: 'tang-duoi', text: 'Tầng dưới quay về sau sáu phút rưỡi. Một động cơ không chịu nổ lại. Máy tính gọi cái khác lên thay, và tháp vẫn chụp trúng.' },
  { name: 've-tinh', text: 'Tầng trên thả 24{hai mươi bốn} vệ tinh Internet{in tơ nét}, bay hơn 22{hai mươi hai} tiếng.' },
  { name: 'lua', text: 'Rồi lao về trong lửa, che bằng gần 19.000{mười chín nghìn} viên gạch chịu nhiệt.' },
  { name: 'dua-tay', text: 'Và cái tháp, lại đưa tay ra.' },
  { name: 'chua-xong', text: 'Nhưng khoan. Chụp được, chưa chắc xài lại được. Chưa có tầng trên nào từng bay lần hai.' },
  { name: 'ket', text: 'Cái hay nhất họ làm không phải là thêm vào, mà là dám bỏ bớt. Còn bạn, đang giữ thứ gì mà thật ra không cần?' },
];
