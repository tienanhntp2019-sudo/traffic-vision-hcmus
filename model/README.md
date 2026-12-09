# Model TensorFlow.js · Traffic Vision HCMUS (5 lớp · Colab MobileNetV2 v2)

Bộ model phân loại ảnh gồm ba tệp cần giữ cùng một thư mục:

| Tệp | Nội dung |
| --- | --- |
| `model.json` | Kiến trúc TensorFlow.js (`MobileNetV2`, `alpha=0.5`) và đường dẫn tới trọng số |
| `weights.bin` | Trọng số MobileNetV2 và lớp phân loại 5 lớp (~3,32 MB) |
| `metadata.json` | Tên model, 5 nhãn (`Khác`, `Ô tô`, `Xe buýt`, `Xe đạp`, `Xe máy`) và kích thước ảnh `224×224` |

## Huấn luyện và kiểm thử (Google Colab T4 GPU)

Huấn luyện chuyển giao (Transfer Learning + Fine-tuning 40 tầng cuối + `class_weight`) trên `MobileNetV2 (alpha=0.5)` với **2.198 ảnh** (1.758 train + 440 validation, chia 80/20), bổ sung 400 ảnh Ô tô sạch từ bộ dữ liệu Đoàn Phúc và 300 ảnh Xe máy đa góc nhìn.

| Lớp | Phân loại đúng / số mẫu kiểm thử | Tỉ lệ đúng |
| --- | ---: | ---: |
| Ô tô | 128 / 140 | 91,4% |
| Xe buýt | 55 / 60 | 91,7% |
| Khác (vật lạ / nền) | 54 / 60 | 90,0% |
| Xe đạp | 48 / 60 | 80,0% |
| Xe máy | 94 / 120 | 78,3% |
| **Tổng** | **379 / 440** | **86,1%** |

Biểu đồ quá trình huấn luyện và ma trận nhầm lẫn được lưu tại `training_summary.png` và `report.json`.
