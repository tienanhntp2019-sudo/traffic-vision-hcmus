# Traffic Vision — Web App AI Nhận Diện Phương Tiện Giao Thông

Đồ án 2 môn **Nhập môn Công nghệ Thông tin (CSC00004)** — Khoa Công nghệ Thông tin, Trường ĐH Khoa học Tự nhiên, ĐHQG-HCM.

**Nhóm thực hiện:** Lee Siblings and Bro Nguyen

## Link dùng thử trực tiếp
- **Website (GitHub Pages):** https://tienanhntp2019-sudo.github.io/traffic-vision-hcmus/
- **Mã nguồn (GitHub):** https://github.com/tienanhntp2019-sudo/traffic-vision-hcmus

*(Có thể mở trực tiếp trên điện thoại bằng link trên hoặc quét mã QR trên poster của nhóm. Trang chạy hoàn toàn trên trình duyệt, không gửi ảnh lên máy chủ.)*

## Giới thiệu dự án
**Traffic Vision** là ứng dụng web nhỏ giúp nhận diện và đếm các phương tiện giao thông xuất hiện trong ảnh tải lên hoặc chụp trực tiếp bằng camera điện thoại.

- **Các lớp AI nhận diện (5 lớp):** `Ô tô`, `Xe máy`, `Xe buýt`, `Xe đạp`, và `Khác` (dùng để nhận biết vật lạ / cảnh nền không phải phương tiện).
- **Cách hoạt động:**
  1. Mô hình **YOLOv8n** (chạy trực tiếp trên trình duyệt qua ONNX Runtime Web) xác định vị trí các phương tiện trong ảnh.
  2. Mô hình phân loại ảnh **MobileNetV2 (alpha=0.5, TensorFlow.js)** do nhóm huấn luyện trên Google Colab (**5.000 ảnh** — 1.000 ảnh/lớp từ dữ liệu nhóm + Kaggle, độ chính xác kiểm thử **92,7%** trên 1.000 ảnh: Khác 99,0%, Xe đạp 94,0%, Xe máy 91,5%, Ô tô 91,0%, Xe buýt 88,0%) phân loại lại các vùng xe và lọc vật lạ (`Khác`).
  3. Trang web tự động vẽ khung, gắn nhãn và thống kê số lượng từng loại xe.

## Cấu trúc thư mục chính
- `index.html`, `styles.css`, `camera-extra.css`, `app.js`, `config.js`: mã nguồn giao diện và logic nhận diện trên web.
- `model/`: mô hình TensorFlow.js 5 lớp của nhóm (`model.json`, `weights.bin`, `metadata.json`, kèm báo cáo `report.json` và biểu đồ `training_summary.png`).
- `colab/train_traffic_vision_colab.ipynb`: notebook Google Colab nhóm dùng để huấn luyện và xuất model.
- `docs/`: bảng bộ thử (`bo-test.csv`), hướng dẫn thu dữ liệu và dàn ý poster.

## Thành viên nhóm
| Thành viên | Phụ trách | Công việc chính |
| --- | --- | --- |
| Tiến Anh | Web, Colab & GitHub | Thu thập dữ liệu, xây dựng trang web, huấn luyện model bằng Google Colab và triển khai trên GitHub Pages. |
| Nhật Anh | Dữ liệu | Thu thập dữ liệu, cắt và gán nhãn ảnh, tách dữ liệu huấn luyện và kiểm thử. |
| Đoàn Phúc | Huấn luyện AI & Dữ liệu | Thu thập dữ liệu, huấn luyện thử nghiệm trong Teachable Machine và xuất model TensorFlow.js. |
| Thanh Ngân | Huấn luyện AI & Dữ liệu | Thu thập dữ liệu, huấn luyện AI, tinh chỉnh tham số và đánh giá kết quả phân loại. |
| Nam Minh | Kiểm thử & Báo cáo | Thu thập dữ liệu, đối chiếu kết quả, ghi nhận lỗi và chuẩn bị nội dung trình bày. |

## Nhóm đã dùng AI vào những việc gì?
Theo đúng quy định môn học, nhóm có sử dụng công cụ AI hỗ trợ trong các khâu sau:
- Hỗ trợ viết và chỉnh sửa giao diện HTML/CSS/JavaScript (tích hợp camera, vẽ khung nhận diện, lọc lớp `Khác`).
- Hỗ trợ viết notebook Python trên Google Colab để huấn luyện MobileNetV2 và xuất mô hình sang định dạng TensorFlow.js.

## Chạy thử trên máy tính
```bash
python -m http.server 8000
```
Sau đó mở trình duyệt tại `http://localhost:8000` (tính năng bật camera yêu cầu chạy qua `localhost` hoặc `https://` trên GitHub Pages).
