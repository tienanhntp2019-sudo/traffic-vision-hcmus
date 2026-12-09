# Model TensorFlow.js · Traffic Vision HCMUS (5 lớp · Colab MobileNetV2)

Bộ model phân loại ảnh gồm ba tệp cần giữ cùng một thư mục:

| Tệp | Nội dung |
| --- | --- |
| `model.json` | Kiến trúc TensorFlow.js (`MobileNetV2`, `alpha=0.35`) và đường dẫn tới trọng số |
| `weights.bin` | Trọng số MobileNetV2 và lớp phân loại 5 lớp (~2,05 MB) |
| `metadata.json` | Tên model, 5 nhãn (`Khác`, `Ô tô`, `Xe buýt`, `Xe đạp`, `Xe máy`) và kích thước ảnh `224×224` |

Bản web Traffic Vision tự nạp bộ tệp này từ `./model/` bằng `tmImage.load("./model/model.json", "./model/metadata.json")`.

## Huấn luyện và kiểm thử (Google Colab T4 GPU)

Huấn luyện chuyển giao (Transfer Learning + Fine-tuning 30 tầng cuối) trên `MobileNetV2 (alpha=0.35)` với 1.498 ảnh (1.198 ảnh train + 300 ảnh validation, chia 80/20 theo từng lớp).

| Lớp | Phân loại đúng / số mẫu kiểm thử | Tỉ lệ đúng |
| --- | ---: | ---: |
| Khác (vật lạ / nền) | 53 / 60 | 88,3% |
| Ô tô | 42 / 60 | 70,0% |
| Xe buýt | 51 / 60 | 85,0% |
| Xe đạp | 52 / 60 | 86,7% |
| Xe máy | 47 / 60 | 78,3% |
| **Tổng** | **245 / 300** | **81,7%** |

Biểu đồ quá trình huấn luyện và ma trận nhầm lẫn được lưu tại `training_summary.png` và `report.json`.
