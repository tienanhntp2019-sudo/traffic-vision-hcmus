# MẪU: cách thống kê và vẽ biểu đồ (số liệu dưới đây là GIẢ LẬP, chỉ để xem cách làm)

Với `bo-test-MAU-vi-du.csv`: 16 lần, đúng 9 → **56%**.

| Loại tình huống | Số lần | Đúng | Tỉ lệ đúng v1 (mẫu) | Tỉ lệ đúng v2 (mẫu, giả định) |
| --- | ---: | ---: | ---: | ---: |
| Bình thường | 5 | 5 | 100% | 100% |
| Điều kiện khác | 6 | 3 | 50% | 83% |
| Vật lạ | 5 | 3 | 60% | 80% |

## Làm trong Google Sheets
1. File → Import → tải `bo-test.csv`.
2. Cột H ghi "Đúng"/"Sai". Ở bảng thống kê:
   - Số lần: `=COUNTIF(D:D,"Bình thường")`
   - Số đúng: `=COUNTIFS(D:D,"Bình thường",H:H,"Đúng")`
   - Tỉ lệ: `=số đúng / số lần`
3. Bôi bảng thống kê → Insert → Chart → Column chart, mỗi loại tình huống hai cột (v1, v2).

## Ghi "đã sửa gì" giữa v1 và v2 (ví dụ viết mẫu)
- Lỗi ban đêm → thêm 20 ảnh chụp tối mỗi lớp.
- Nhầm xe đồ chơi/con chó → thêm lớp "Khác/Nền" với ảnh vật lạ.
- Xe bị che → thêm ảnh che một phần.
Sau đó huấn luyện lại, chạy lại đúng 16 lần test, điền cột v2.

> Khi nộp, xóa toàn bộ dòng [MẪU] và dùng kết quả thử thật của nhóm.
