# 📝 ระบบ Web Application สร้างใบงานนักเรียนอัตโนมัติ

ระบบเว็บแอปสำหรับครู ใช้สร้าง "ใบงานนักเรียน" อัตโนมัติด้วย AI (Google Gemini API)
เพียงเลือกวิชา ระดับชั้น เรื่อง และรูปแบบคำถาม ระบบจะสร้างใบงานพร้อมเฉลยในรูปแบบ
ที่จัดหน้าสวยงาม พร้อมสั่งพิมพ์หรือบันทึกเป็น PDF ได้ทันที

> **Backend:** Google Apps Script (GAS) · **AI:** Gemini API · **UI:** Responsive HTML/CSS/JS

---

## ✨ ฟีเจอร์

- **ฟอร์มกรอกข้อมูล** รองรับ Responsive (มือถือ/แท็บเล็ต/คอมพิวเตอร์)
  - Dropdown เลือกวิชา (10 วิชา)
  - Dropdown เลือกระดับชั้น (ป.1 – ม.6)
  - ช่องกรอกหัวข้อ/เรื่อง
  - Dropdown รูปแบบคำถาม (ช้อยส์ / เขียนตอบ / เติมคำ)
  - ช่องกรอก "บริบทเพิ่มเติม" เพื่อให้ใบงานสมจริง
    (เช่น *"โรงเรียนมีแต่เครื่องคอมพิวเตอร์ตั้งโต๊ะ ไม่มีแท็บเล็ต"*)
- **เชื่อมต่อ Gemini API** สร้างเนื้อหาใบงานอัตโนมัติ
- **String manipulation** ลบคำว่า "คำถาม"/"Question" นำหน้าข้อ ให้เหลือเพียงเลขลำดับ
- **Print-friendly** ปุ่มพิมพ์/บันทึก PDF, ปุ่มคัดลอกข้อความ, หัวกระดาษ ชื่อ-สกุล/เลขที่

---

## 📂 โครงสร้างไฟล์

| ไฟล์ | หน้าที่ |
|------|---------|
| `Code.gs` | Backend: รับฟอร์ม, สร้าง Prompt, เรียก API, จัดการข้อความ |
| `Index.html` | Frontend: ฟอร์ม + แสดงผลใบงาน (Responsive + Print CSS) |
| `appsscript.json` | Manifest: ตั้งค่า Web App + OAuth scope |

---

## 🚀 วิธีติดตั้งและใช้งาน

### 1. สร้างโปรเจกต์ Apps Script
1. ไปที่ [script.google.com](https://script.google.com) → **New project**
2. สร้างไฟล์ตามนี้แล้ววางโค้ดจาก repo นี้:
   - `Code.gs`
   - `Index.html` (เมนู **+** → HTML → ตั้งชื่อ `Index`)
   - เปิด **Project Settings** → ติ๊ก *Show "appsscript.json"* แล้ววางค่า manifest

> หรือใช้ [`clasp`](https://github.com/google/clasp) push ขึ้นไปทั้งโปรเจกต์ก็ได้

### 2. ขอ Gemini API Key (ฟรี)
- ไปที่ [Google AI Studio](https://aistudio.google.com/app/apikey) → **Create API key**

### 3. ตั้งค่า API Key อย่างปลอดภัย
**ห้าม** ฮาร์ดโค้ด Key ลงในไฟล์โดยตรง — ให้เก็บใน Script Properties แทน:

- **วิธี A (แนะนำ):** เปิด `Code.gs` → แก้ค่า `MY_KEY` ในฟังก์ชัน `setApiKey()`
  → เลือกฟังก์ชัน `setApiKey` แล้วกด **Run** หนึ่งครั้ง → **ลบ Key ออกจากโค้ด**
- **วิธี B:** **Project Settings** → **Script Properties** → Add property
  - Property: `GEMINI_API_KEY`
  - Value: `<API Key ของคุณ>`

### 4. Deploy เป็น Web App
1. **Deploy** → **New deployment** → เลือก **Web app**
2. ตั้งค่า:
   - Execute as: **Me**
   - Who has access: **Anyone** (หรือ Anyone with Google account ตามต้องการ)
3. กด **Deploy** → อนุญาตสิทธิ์ (Authorize) → คัดลอก **Web app URL** ไปใช้งาน

---

## 🔧 การปรับแต่ง

- เปลี่ยนโมเดล: แก้ค่า `GEMINI_MODEL` ใน `Code.gs` (เช่น `gemini-1.5-pro` เพื่อคุณภาพสูงขึ้น)
- ปรับความสร้างสรรค์: แก้ `temperature` / `maxOutputTokens` ใน `callGeminiApi()`
- เพิ่ม/ลดวิชาหรือระดับชั้น: แก้ `<option>` ใน `Index.html`

---

## 💡 เคล็ดลับการใช้งานจริง

ที่ช่อง **บริบท/เงื่อนไขเพิ่มเติม** ให้ระบุสภาพแวดล้อมจริงของห้องเรียน เพื่อให้ใบงาน
สอดคล้องกับอุปกรณ์/ทรัพยากรที่มีอยู่ เช่น:

```
วิชา: คอมพิวเตอร์ | เรื่อง: ส่วนประกอบของคอมพิวเตอร์
บริบท: โรงเรียนมีแต่เครื่องคอมพิวเตอร์ตั้งโต๊ะ ไม่มีแท็บเล็ต
```
