/**
 * ============================================================================
 * ระบบ Web Application สร้างใบงานนักเรียนอัตโนมัติ (Auto Worksheet Generator)
 * ----------------------------------------------------------------------------
 * Backend: Google Apps Script (GAS)
 * AI API : Google Gemini API
 *
 * ภาพรวมการทำงาน:
 *   1) doGet()            -> เสิร์ฟหน้าเว็บ (Index.html)
 *   2) generateWorksheet()-> รับข้อมูลจากฟอร์ม, สร้าง Prompt, เรียก Gemini API
 *   3) callGeminiApi()    -> จัดการ Payload + ยิง HTTP Request ไปยัง API
 *   4) cleanUpText()      -> จัดการข้อความ (String manipulation) ทำความสะอาดผลลัพธ์
 * ============================================================================
 */

/* ===========================================================================
 *  ส่วนที่ 1: การตั้งค่า API KEY  (สำคัญมาก - อ่านคอมเมนต์ให้ครบ)
 * ===========================================================================
 *
 * เราจะ "ไม่" ฮาร์ดโค้ด (hard-code) API Key ไว้ในไฟล์โค้ดโดยตรง เพราะถ้า
 * เผยแพร่/แชร์โปรเจกต์ Key จะรั่วไหลได้ทันที. แนวทางที่ปลอดภัยกว่าคือเก็บ Key
 * ไว้ใน "Script Properties" ซึ่งเป็นที่เก็บค่าลับของโปรเจกต์ GAS โดยเฉพาะ.
 *
 * วิธีตั้งค่า Key (ทำครั้งเดียว):
 *   วิธี A (แนะนำ): รันฟังก์ชัน setApiKey() ด้านล่างหนึ่งครั้ง โดยใส่ Key ของคุณ
 *                   ลงไป แล้ว "ลบ Key ออกจากโค้ด" หลังรันเสร็จ
 *   วิธี B: เมนู Project Settings (เฟือง) -> Script Properties -> Add property
 *           ตั้ง Property = GEMINI_API_KEY, Value = <API Key ของคุณ>
 *
 * ขอ Gemini API Key ได้ฟรีที่: https://aistudio.google.com/app/apikey
 * --------------------------------------------------------------------------- */

// ค่าคงที่สำหรับชื่อ Property ที่ใช้เก็บ Key และโมเดลที่เรียกใช้
const API_KEY_PROPERTY = 'GEMINI_API_KEY';
const GEMINI_MODEL = 'gemini-1.5-flash'; // โมเดลเร็ว ประหยัด เหมาะกับการสร้างใบงาน

/**
 * ตั้งค่า API Key ลงใน Script Properties (รันด้วยมือเพียงครั้งเดียว)
 * คำเตือน: หลังรันสำเร็จแล้ว ให้ลบค่า Key ออกจากบรรทัดด้านล่างทันที
 */
function setApiKey() {
  const MY_KEY = 'ใส่_GEMINI_API_KEY_ของคุณตรงนี้'; // <-- แก้ไขแล้วรันครั้งเดียว
  PropertiesService.getScriptProperties().setProperty(API_KEY_PROPERTY, MY_KEY);
  Logger.log('บันทึก API Key เรียบร้อยแล้ว (อย่าลืมลบ Key ออกจากโค้ด)');
}

/**
 * ดึง API Key จาก Script Properties มาใช้งานตอน Runtime
 * @return {string} API Key
 */
function getApiKey() {
  const key = PropertiesService.getScriptProperties().getProperty(API_KEY_PROPERTY);
  if (!key) {
    // ถ้ายังไม่ได้ตั้งค่า Key ให้โยน error เพื่อแจ้งเตือนผู้ดูแลระบบ
    throw new Error('ยังไม่ได้ตั้งค่า GEMINI_API_KEY กรุณารันฟังก์ชัน setApiKey() ก่อน');
  }
  return key;
}

/* ===========================================================================
 *  ส่วนที่ 2: การเสิร์ฟหน้าเว็บ
 * =========================================================================== */

/**
 * จุดเริ่มต้นของ Web App - เสิร์ฟไฟล์ Index.html
 */
function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('ระบบสร้างใบงานนักเรียนอัตโนมัติ')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1') // รองรับ Responsive
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ===========================================================================
 *  ส่วนที่ 3: ฟังก์ชันหลัก - สร้างใบงาน
 * =========================================================================== */

/**
 * รับข้อมูลจากฟอร์ม (ฝั่ง client) สร้าง Prompt และเรียก Gemini API
 * @param {Object} formData - { subject, gradeLevel, topic, questionType, context, amount }
 * @return {Object} { success: boolean, worksheet?: string, error?: string }
 */
function generateWorksheet(formData) {
  try {
    // 3.1 ตรวจสอบความถูกต้องของข้อมูลที่รับมา (Validation)
    const subject = (formData.subject || '').trim();
    const gradeLevel = (formData.gradeLevel || '').trim();
    const topic = (formData.topic || '').trim();
    const questionType = (formData.questionType || '').trim();
    const context = (formData.context || '').trim();         // บริบทเพิ่มเติม (optional)
    const amount = parseInt(formData.amount, 10) || 5;        // จำนวนข้อ (ค่าเริ่มต้น 5)

    if (!subject || !gradeLevel || !topic || !questionType) {
      return { success: false, error: 'กรุณากรอกข้อมูลให้ครบทุกช่อง (วิชา, ระดับชั้น, เรื่อง, รูปแบบ)' };
    }

    // 3.2 สร้าง Prompt ที่ละเอียดเพื่อให้ AI สร้างใบงานคุณภาพ
    const prompt = buildPrompt(subject, gradeLevel, topic, questionType, context, amount);

    // 3.3 เรียก Gemini API
    const rawResult = callGeminiApi(prompt);

    // 3.4 จัดการ/ทำความสะอาดข้อความที่ได้กลับมา
    const cleaned = cleanUpText(rawResult);

    return { success: true, worksheet: cleaned };
  } catch (err) {
    // ส่งข้อความ error กลับไปแสดงผลฝั่งหน้าเว็บ
    return { success: false, error: 'เกิดข้อผิดพลาด: ' + err.message };
  }
}

/**
 * สร้างคำสั่ง (Prompt) สำหรับส่งให้ AI
 */
function buildPrompt(subject, gradeLevel, topic, questionType, context, amount) {
  // กำหนดคำอธิบายรูปแบบคำถามตามที่ผู้ใช้เลือก
  const formatGuide = {
    'ช้อยส์': 'แบบปรนัย 4 ตัวเลือก (ก/ข/ค/ง) พร้อมเฉลยและคำอธิบายสั้น ๆ ท้ายใบงาน',
    'เขียนตอบ': 'แบบอัตนัย (เขียนตอบ/บรรยาย) พร้อมเว้นบรรทัดสำหรับเขียนคำตอบ และแนวคำตอบท้ายใบงาน',
    'เติมคำ': 'แบบเติมคำในช่องว่าง พร้อมเฉลยคำตอบที่ถูกต้องท้ายใบงาน'
  };
  const formatText = formatGuide[questionType] || questionType;

  // ส่วนบริบทเพิ่มเติม (ถ้าผู้ใช้กรอกมา) เพื่อให้ใบงานสมจริงตามสภาพแวดล้อมจริง
  const contextText = context
    ? `\n- บริบท/เงื่อนไขเพิ่มเติมที่ต้องคำนึงถึง: ${context}`
    : '';

  return [
    'คุณคือครูผู้เชี่ยวชาญด้านการออกแบบสื่อการเรียนการสอนของไทย',
    `จงสร้างใบงานสำหรับนักเรียนตามรายละเอียดต่อไปนี้:`,
    `- วิชา: ${subject}`,
    `- ระดับชั้น: ${gradeLevel}`,
    `- เรื่อง/หัวข้อ: ${topic}`,
    `- รูปแบบคำถาม: ${formatText}`,
    `- จำนวน: ${amount} ข้อ`,
    contextText,
    '',
    'ข้อกำหนดการตอบ:',
    '1. ใช้ภาษาไทยที่เหมาะสมกับระดับชั้นที่ระบุ',
    '2. ขึ้นต้นแต่ละข้อด้วยตัวเลขลำดับตามด้วยจุด เช่น "1." "2." "3." (ห้ามใช้คำว่า "คำถาม" หรือ "Question" นำหน้า)',
    '3. เนื้อหาต้องถูกต้องตามหลักวิชาการและสอดคล้องกับบริบทที่ให้มา',
    '4. ใส่ส่วน "เฉลย" ไว้ท้ายสุดของใบงาน',
    '5. ตอบเป็นข้อความล้วน (plain text) ไม่ต้องใส่สัญลักษณ์ markdown เช่น # หรือ *'
  ].join('\n');
}

/* ===========================================================================
 *  ส่วนที่ 4: การจัดการ Payload และเรียก Gemini API
 * ===========================================================================
 *
 * โครงสร้าง Payload ของ Gemini API (REST v1beta) มีดังนี้:
 *   {
 *     "contents": [ { "parts": [ { "text": "<prompt>" } ] } ],
 *     "generationConfig": { ... ตั้งค่าการสร้างผลลัพธ์ ... }
 *   }
 * เราจะประกอบ object นี้ใน JavaScript แล้วแปลงเป็น JSON ก่อนส่งออกไป
 * --------------------------------------------------------------------------- */

/**
 * เรียก Gemini API ด้วย Prompt ที่กำหนด
 * @param {string} prompt
 * @return {string} ข้อความใบงานที่ AI สร้างขึ้น (ดิบ ยังไม่ทำความสะอาด)
 */
function callGeminiApi(prompt) {
  const apiKey = getApiKey();

  // 4.1 สร้าง Endpoint URL พร้อมแนบ API Key ผ่าน query string
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/'
            + GEMINI_MODEL + ':generateContent?key=' + encodeURIComponent(apiKey);

  // 4.2 ประกอบ Payload (เนื้อหาที่จะส่งให้ API)
  //     - contents: คือ "ข้อความ/คำสั่ง" ที่เราต้องการส่งให้โมเดล
  //     - generationConfig: ค่าควบคุมพฤติกรรมการสร้างคำตอบ
  //         * temperature      : ความสร้างสรรค์ (0=ตายตัว, 1=หลากหลาย) -> 0.7 กำลังดี
  //         * maxOutputTokens  : ความยาวผลลัพธ์สูงสุด
  //         * topP / topK       : ควบคุมการสุ่มเลือกคำ
  const payload = {
    contents: [
      {
        parts: [
          { text: prompt }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 2048,
      topP: 0.95,
      topK: 40
    }
  };

  // 4.3 ตั้งค่า options สำหรับ UrlFetchApp
  //     - method               : POST (Gemini ต้องส่งแบบ POST)
  //     - contentType          : application/json
  //     - payload              : แปลง object เป็น JSON string ด้วย JSON.stringify
  //     - muteHttpExceptions   : true เพื่อให้เราอ่าน error body เองได้ (ไม่ throw ทันที)
  const options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  // 4.4 ยิง Request
  const response = UrlFetchApp.fetch(url, options);
  const statusCode = response.getResponseCode();
  const body = response.getContentText();

  // 4.5 ตรวจสอบสถานะการตอบกลับ
  if (statusCode !== 200) {
    throw new Error('Gemini API ตอบกลับด้วยสถานะ ' + statusCode + ': ' + body);
  }

  // 4.6 แกะผลลัพธ์ออกจากโครงสร้าง JSON ที่ API ส่งกลับมา
  //     เส้นทางข้อมูล: candidates[0].content.parts[0].text
  const json = JSON.parse(body);
  if (!json.candidates || !json.candidates.length) {
    throw new Error('API ไม่ได้ส่งผลลัพธ์กลับมา (อาจถูกบล็อกด้วยตัวกรองความปลอดภัย)');
  }
  return json.candidates[0].content.parts[0].text;
}

/* ===========================================================================
 *  ส่วนที่ 5: การจัดการข้อความ (String Manipulation)
 * ===========================================================================
 *
 * ตามโจทย์: ต้องลบคำว่า "คำถาม" หรือ "Question" ที่นำหน้าข้อออก ให้เหลือเพียง
 * ตัวเลขลำดับข้อเท่านั้น เช่น
 *      "คำถามที่ 1. ..."  ->  "1. ..."
 *      "Question 2: ..."  ->  "2: ..."
 * --------------------------------------------------------------------------- */

/**
 * ทำความสะอาดผลลัพธ์ที่ได้จาก AI
 * @param {string} text
 * @return {string} ข้อความที่จัดรูปแล้ว
 */
function cleanUpText(text) {
  if (!text) return '';

  let result = text;

  // 5.1 ลบคำว่า "คำถามที่" / "คำถาม" / "ข้อที่" ที่นำหน้าตัวเลขออก
  //     รูปแบบ regex: คำเหล่านี้ + ช่องว่าง(ถ้ามี) + ตัวเลข -> เก็บไว้เฉพาะตัวเลข
  //     ใช้ flag 'gm' : g=ทุกตำแหน่ง, m=ทำงานแยกทีละบรรทัด (^ คือต้นบรรทัด)
  result = result.replace(/^\s*(?:คำถามที่|คำถาม|ข้อที่|ข้อ)\s*(\d+)/gm, '$1');

  // 5.2 ลบคำว่า "Question" (ไม่สนตัวพิมพ์เล็ก/ใหญ่) ที่นำหน้าตัวเลขออก
  result = result.replace(/^\s*Question\s*(\d+)/gim, '$1');

  // 5.3 ลบสัญลักษณ์ markdown ที่อาจหลงเหลือมา (#, *, `) เพื่อให้พิมพ์สวย
  result = result.replace(/[#*`]/g, '');

  // 5.4 ตัดบรรทัดว่างที่ซ้ำซ้อน (เกิน 2 บรรทัด) ให้เหลือ 2 บรรทัด
  result = result.replace(/\n{3,}/g, '\n\n');

  // 5.5 ตัดช่องว่างหัวท้ายของทั้งก้อน
  return result.trim();
}

/**
 * ฟังก์ชันช่วย include ไฟล์ย่อย (CSS/JS) เข้าไปใน HTML หลัก
 * เรียกใช้ในไฟล์ HTML ด้วย <?!= include('ชื่อไฟล์') ?>
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}
