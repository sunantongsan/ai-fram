# Tui Farm ทุยฟาร์ม

เกมทำนาข้าวไทย ลุงมีกับเจ้าทุย (ควายคู่ใจ) เริ่มจากนา 3 ไร่ ไปสู่ฟาร์มไฮเทค

- `src/` โค้ดเกม (รวมเป็น `web/game.js` ด้วย `node scripts/bundle.cjs`)
- `web/` หน้าเกมและรูป (`web/assets/`)
- `tests/run.cjs` ทดสอบระบบเกมแบบไม่ต้องเปิดจอ
- push ขึ้น `main` ทุกครั้ง → ส่งแพตช์ขึ้น GitHub Pages (แอปอัปเดตเองตอนเปิดเกม) และเล่นในเบราว์เซอร์ได้ที่ `/play/`
- ข้อความ commit มีคำว่า `[apk]` → สร้าง APK ทดสอบไว้ที่ Releases
- ตั้งค่าครั้งเดียว: Settings → Pages → Source: **GitHub Actions**

## ใส่รูปจริงแทนภาพชั่วคราว

วางไฟล์ `.png` หรือ `.webp` ลงใน `web/assets/` ตามชื่อด้านล่าง เกมจะใช้รูปนั้นแทนภาพวาดชั่วคราวเอง ไม่ต้องแก้โค้ด

| ชื่อไฟล์ | รูป |
|---|---|
| `farmer_front` / `farmer_back` | ลุงมี ด้านหน้า / ด้านหลัง (พื้นโปร่งใส เท้าชิดขอบล่าง) |
| `tui_front` / `tui_back` / `tui_happy` | เจ้าทุย ด้านหน้า / ด้านหลัง / ยิ้มมีความสุข |
| `field_dry` `field_plowed` `field_seedling` `field_young` `field_heading` `field_ripe` `field_stubble` | แปลงนา 7 สภาพ ภาพเต็มกรอบ สัดส่วน 3:2 |
| `house` `barn` `mill` `coop` | บ้านไม้ใต้ถุนสูง, ยุ้งฉาง, โรงสี, สหกรณ์การเกษตร |
| `yard_empty` / `yard_rice` | ลานตากข้าว ว่าง / มีข้าวตาก (สัดส่วน 2:1) |
| `weed` `bird` `scarecrow` `cat` `cart` `palm` | วัชพืช, นก, หุ่นไล่กา, แมว, เกวียน, ต้นตาล |
| `plow` `sickle` `seedlings` `bucket` | คันไถ, เคียว, กำกล้า, ถังน้ำ |
| `grass` | พื้นหญ้าต่อกันได้ไม่มีรอยต่อ |

ไอคอนแอป: `app/src/main/res/drawable-nodpi/farm_icon.png` (512×512)
