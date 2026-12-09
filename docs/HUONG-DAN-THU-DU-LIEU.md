# Hướng dẫn thu dữ liệu và huấn luyện lại (mục 1 của đề)

Yêu cầu đề: ≥4 lớp, mỗi lớp ≥60 ảnh do nhóm tự chụp, ≥4 thành viên cùng thu.

## Lớp đề xuất
`Ô tô`, `Xe máy`, `Xe buýt`, `Xe đạp` (+ tùy chọn `Khác/Nền`). Bỏ Xe tải nếu không đủ ảnh.

## Chia việc (mỗi người ≥15 ảnh/lớp → ≥60 ảnh/lớp)
| Thành viên | Ô tô | Xe máy | Xe buýt | Xe đạp |
| --- | --- | --- | --- | --- |
| Tiến Anh | 15 | 15 | 15 | 15 |
| Nhật Anh | 15 | 15 | 15 | 15 |
| Đoàn Phúc | 15 | 15 | 15 | 15 |
| Thanh Ngân | 15 | 15 | 15 | 15 |

Mẹo: chụp nhiều góc, nhiều thời điểm, nền khác nhau, xe gần/xa. Giữ riêng ~10 ảnh/lớp làm ảnh test, không đưa vào huấn luyện.

## Huấn luyện
1. teachablemachine.withgoogle.com → Image Project → Standard image model.
2. Tạo lớp, tải ảnh lên, Train Model (giữ mặc định hoặc 50 epoch).
3. Export Model → TensorFlow.js → Download → chép `model.json`, `metadata.json`, `weights.bin` vào `model/`.
4. Trong `metadata.json`, đặt `"modelName": "Traffic Vision HCMUS"` nếu muốn dùng logic giữ nhãn YOLO, hoặc đổi tên khác để TM phân loại mọi vùng xe. Gợi ý: xóa `userMetadata.vehicleCrop` nếu ảnh nhóm chụp cả xe (không letterbox).
5. Tải lại web và kiểm tra bằng bộ test.

## Quy trình 2 phiên bản
- **v1**: huấn luyện lần đầu, chạy `docs/bo-test.csv` (16 lần), tính tỉ lệ đúng theo loại tình huống.
- Phân tích chỗ sai → bổ sung ảnh/lớp/đổi cách thu.
- **v2**: huấn luyện lại, chạy lại đúng bộ test, so sánh. Vẽ biểu đồ cột (Google Sheets) theo loại tình huống.

> Dữ liệu và kết quả test phải do chính nhóm thực hiện; không dùng số liệu bịa.
