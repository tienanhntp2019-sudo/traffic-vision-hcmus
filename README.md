# Bài mẫu 10đ: Traffic Vision (bản tham chiếu của giáo viên)

> **Lưu ý cho giáo viên:** đây là bài mẫu dùng để đối chiếu. Dữ liệu ảnh, kết quả test và model là **minh họa/giả lập**, chưa phải số liệu thật. Học sinh phải tự thu và tự đo.

## Đối chiếu checklist (mục 5.1 trong đề)
| # | Tiêu chí | Trạng thái trong bài mẫu | File/vị trí |
| --- | --- | --- | --- |
| 1 | Web chạy online, quét QR được, dùng được trên điện thoại | Cần triển khai GitHub Pages + QR | `index.html`, camera `app.js` |
| 2 | Ý tưởng đã đăng ký, không trùng | Nhóm tự ghi vào bảng chung | `links.txt` |
| 3 | Web tự viết, đủ 6 phần (mục 3.2), xem tốt trên điện thoại | Giới thiệu · Dùng thử (ảnh + camera) · Hướng dẫn · AI sai khi nào · Thành viên · Kết quả | `index.html`, `styles.css`, `camera-extra.css` |
| 4 | Repo công khai, README, mỗi thành viên ≥3 commit | README có; commit phải do từng tài khoản thật tạo | git history |
| 5 | Bộ test ≥16 lần, đủ 3 loại tình huống, mỗi người ≥4 lần | Bảng mẫu | `docs/bo-test-MAU-vi-du.csv` |
| 6 | 2 phiên bản, ghi rõ đã sửa gì, có biểu đồ | Phần "Hai phiên bản" trên web | `#ket-qua` |
| 7 | Poster đủ nội dung, có QR và ≥4 ví dụ "AI sai khi nào?" | Dàn ý poster | `docs/POSTER-dan-y.md` |

## Yêu cầu dữ liệu (mục 3.1)
≥4 lớp, mỗi lớp ≥60 ảnh do nhóm tự chụp, ≥4 thành viên cùng thu. Xem `docs/HUONG-DAN-THU-DU-LIEU.md`.

## Điểm cộng (mỗi mục 0,5)
- **AI điều khiển web:** nút Chụp và phân tích dùng camera để đếm xe.
- Các mục cộng khác theo đề.

## Chạy thử
```
python -m http.server 8000
```
Mở `http://localhost:8000` (camera cần HTTPS hoặc localhost).
