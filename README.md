# Pink White 3D Digital Cockpit

เว็บแอปพลิเคชันหน้าปัดรถยนต์ 3D แบบ Interactive ระดับ Luxury ในธีมสีขาวมุก (Pearl White) และ Rose Gold สร้างด้วย React, TypeScript, Vite, Three.js, React Three Fiber, Drei, Tailwind CSS และ Lucide React

> ระบบนี้เป็น **การจำลองเพื่อการสาธิตและออกแบบ UI/UX เท่านั้น** ไม่มีการเชื่อมต่อหรือควบคุมรถยนต์จริง

## ฟีเจอร์หลัก

- **3D Instrument Cluster สีขาวมุก & Rose Gold** — แผงหน้าปัดมีความลึกและมิติจริงด้วย `ExtrudeGeometry` และขอบมาตรวัด `LatheGeometry` กระจกใส `MeshPhysicalMaterial` ฐานตั้งพร้อมเงาตกกระทบพื้น แผงระบายความร้อนด้านหลังแบบ `InstancedMesh` และแสงสตูดิโอสว่างสะอาดตา
- **Speedometer (0–260 KM/H)** — เข็มไมล์ 3D เคลื่อนไหวแบบ Smooth Damping พร้อมวงแหวน LED เรืองแสงรอบหน้าปัด และหน้าจอดิจิทัลกลางวงแสดงความเร็ว เกียร์ และเส้นเลี้ยวตามองศาพวงมาลัย
- **RPM & Vehicle Status** — มาตรวัดรอบ 0–8,000 RPM พร้อมโซน Redline (6,500–8,000) เกียร์อัตโนมัติจำลอง 7 สปีด มาตรวัดอุณหภูมิ (°C) น้ำมัน (%) แบตเตอรี่ (% พร้อมระบบ Regen เมื่อเบรก) ODO และ Trip (บันทึกค่าใน `localStorage`)
- **Interactive Controls** — ปุ่ม Start/Stop พร้อมอนิเมชันกวาดเข็มไมล์ตอนสตาร์ท ปุ่ม Reset ระบบ เกียร์ `P / R / N / D` พวงมาลัยหมุนได้ด้วยเมาส์/สัมผัส (-180° ถึง +180°) ไฟเลี้ยวซ้าย/ขวา ไฟหน้า `OFF / LOW / HIGH` และแป้นเหยียบเบรก/คันเร่ง
- **Web Audio Synthesizer** — เสียงเครื่องยนต์จำลองตามรอบ RPM เสียงรีเลย์ไฟเลี้ยว เสียงคลิกปุ่ม/เปลี่ยนเกียร์ เสียงเปิด-ปิดระบบ และปุ่มปิดเสียง
- **Camera & Responsive** — หมุนและซูมดูหน้าปัดได้รอบด้านด้วยเมาส์/สัมผัส ปุ่มสลับมุมมองกล้อง (`Front`, `Angle`, `Rear`) โหมดเต็มหน้าจอ (`Fullscreen`) และแผงควบคุมแบบพับเก็บได้

## การควบคุมด้วยคีย์บอร์ด

| ปุ่ม | การทำงาน |
| :--- | :--- |
| `W` หรือ `Arrow Up` | เหยียบคันเร่ง (กดค้าง) |
| `S` หรือ `Arrow Down` หรือ `Space` | เหยียบเบรก (กดค้าง) |
| `A` หรือ `Arrow Left` | หมุนพวงมาลัยเลี้ยวซ้าย |
| `D` หรือ `Arrow Right` | หมุนพวงมาลัยเลี้ยวขวา |
| `P` | เกียร์ Park |
| `R` | เกียร์ Reverse |
| `N` | เกียร์ Neutral |
| `G` | เกียร์ Drive (`D`) |
| `L` | สลับไฟหน้า (`Off` → `Low` → `High`) |
| `Q` | เปิด/ปิด ไฟเลี้ยวซ้าย |
| `E` | เปิด/ปิด ไฟเลี้ยวขวา |
| `H` | ซ่อน/แสดง แผงควบคุมด้านล่าง |
| `M` | เปิด/ปิด เสียง |
| `F` | เปิด/ปิด โหมดเต็มหน้าจอ |

## วิธีติดตั้งและใช้งาน

```bash
# 1. ติดตั้งแพ็กเกจ
npm install

# 2. รันเซิร์ฟเวอร์พัฒนา (Port 3000)
npm run dev

# 3. ตรวจสอบ TypeScript
npm run lint

# 4. สร้างไฟล์สำหรับ Deploy
npm run build
```

## โครงสร้างโปรเจกต์

- `src/simulation/vehicleEngine.ts` — ลอจิกจำลองความเร็ว รอบเครื่องยนต์ เกียร์อัตโนมัติ พวงมาลัย ไฟ แบตเตอรี่ และ ODO/Trip
- `src/audio/cockpitAudio.ts` — ตัวสังเคราะห์เสียง Web Audio API (ไม่ต้องใช้ไฟล์เสียงภายนอก)
- `src/scene/dialTextures.ts` — ตัวสร้างลวดลายหน้าปัดความละเอียดสูงและหน้าจอ LCD แบบเรียลไทม์ด้วย HTML5 Canvas
- `src/scene/materials.ts` — คลังวัสดุ PBR สีขาวมุก Rose Gold และกระจกใส
- `src/scene/InstrumentCluster.tsx` — โมเดลหน้าปัด 3D เข็มไมล์ LED ไฟเลี้ยว ลำแสงไฟหน้า และโครงหลัง
- `src/scene/CockpitCanvas.tsx` — Canvas 3D แสงสตูดิโอ Environment Map และกล้องที่สลับมุมมองได้นุ่มนวล
- `src/components/SteeringWheelControl.tsx` — พวงมาลัยจำลองแบบลากหมุนซ้าย/ขวาได้พร้อมคืนศูนย์อัตโนมัติ
- `src/components/ControlDock.tsx` — แผงควบคุมด้านล่างแบบพับเก็บได้ รองรับ Desktop และ Tablet
