# Model TensorFlow.js · Traffic Vision HCMUS

Bộ model phân loại ảnh của **Lee Siblings and Bro Nguyen** gồm ba tệp cần giữ cùng một thư mục.

| Tệp | Nội dung |
| --- | --- |
| `model.json` | Kiến trúc TensorFlow.js và đường dẫn đến trọng số |
| `weights.bin` | Trọng số MobileNetV2 và lớp phân loại |
| `metadata.json` | Tên model, nhãn và cách chuẩn bị ảnh |

Bản web Traffic Vision đã tự nạp bộ tệp này từ `./model/`. Nếu dùng ở web khác, nạp bằng `tmImage.load("./model/model.json", "./model/metadata.json")`. Đưa vào một vùng chứa xe, căn giữa trên ảnh vuông 224 × 224 có nền xám `#777` và giữ tỷ lệ xe. Gọi `model.predict(canvas)` để lấy xác suất của bốn lớp.

## Huấn luyện và kiểm thử

Dùng thư viện [Teachable Machine Image 0.8.5](https://github.com/googlecreativelab/teachablemachine-community/tree/master/libraries/image) để huấn luyện chuyển giao trên MobileNetV2, với TensorFlow.js 4.22.0. Lớp phân loại được huấn luyện trong 24 epoch, kích thước batch 24 và learning rate 0,001.

Dữ liệu gồm vùng xe cắt theo nhãn [COCO 2017](https://cocodataset.org/#download). Tập dùng để huấn luyện gồm 721 vùng gốc và 116 biến thể tăng cường. Tập kiểm thử tách theo ảnh gốc trước khi tăng cường và gồm 166 vùng xe từ 149 ảnh.

| Lớp | Phân loại đúng / số mẫu kiểm thử |
| --- | ---: |
| Ô tô | 51 / 53 |
| Xe máy | 53 / 57 |
| Xe buýt | 37 / 48 |
| Xe tải | 2 / 8 |
| **Tổng** | **143 / 166 (86,1%)** |

Tập xe tải nhỏ và model thường nhầm xe tải với ô tô hoặc xe buýt. Chỉ số trên đo phân loại vùng xe. Trong web, YOLOv8n tìm khung, phân loại và đếm xe. Traffic Vision hỗ trợ phân loại lại các vùng phù hợp.
