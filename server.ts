import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini API client if API key is present
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
  try {
    ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
    console.log("Gemini client initialized successfully.");
  } catch (error) {
    console.error("Failed to initialize Gemini client:", error);
  }
} else {
  console.log("No GEMINI_API_KEY found, running in Mock Assistant mode.");
}

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", mode: ai ? "gemini" : "mock" });
});

// Helper for generating fallback responses in the specified 5-part format
function getFallbackResponse(message: string, role: string, isOnline: boolean): string {
  const normalizedMsg = message.toLowerCase();
  let actionContent = "";
  let insights = "";
  let suggestions = "";
  let alerts = "";

  if (normalizedMsg.includes("ocr") || normalizedMsg.includes("quét") || normalizedMsg.includes("trích xuất")) {
    actionContent = `Tôi đã kích hoạt bộ quét tài liệu OCR thông minh. Đang trích xuất nội dung từ tệp ảnh bài giảng đã chọn. Văn bản được nhận diện gồm các mục lục chính, phương trình toán học cơ bản và danh sách bài tập chương 3.`;
    insights = `- Độ chính xác OCR: 98.4%\n- Số lượng ký tự nhận diện: 1,450 ký tự\n- Định dạng phát hiện: Văn bản toán học + Tiếng Việt có dấu`;
    suggestions = `Tôi nhận thấy có 5 bài tập thực hành trong ảnh bài giảng này. Bạn có muốn tôi tự động tạo một trò chơi đố vui (Quiz) hoặc phân phối chúng thành bài tập về nhà trên hệ thống Gamification không?`;
    alerts = `Quyền sở hữu tệp thuộc về vai trò Giáo viên (${role}). Chế độ tự động mã hóa đầu cuối đã được kích hoạt đối với tệp tài liệu này.`;
  } else if (normalizedMsg.includes("điểm danh") || normalizedMsg.includes("attendance") || normalizedMsg.includes("faceid") || normalizedMsg.includes("gps")) {
    actionContent = `Hệ thống vừa đối sánh danh sách lớp với dữ liệu GPS lớp học và FaceID camera tại cửa. Ghi nhận điểm danh tự động hoàn tất cho ca học hiện tại.`;
    insights = `- Sĩ số lớp: 35/35 học sinh có mặt\n- 32 học sinh được xác thực tự động qua FaceID\n- 3 học sinh điểm danh bổ sung thành công qua xác định vị trí GPS (sai số dưới 5m)\n- Tỷ lệ chuyên cần tuần này: 98.2%`;
    suggestions = `Học sinh Nguyễn Văn An vừa cập nhật điểm danh trễ 5 phút qua định vị GPS ngoài hành lang. Bạn có muốn điều chỉnh trạng thái chuyên cần của em ấy và gửi thông báo trực tiếp đến phụ huynh không?`;
    alerts = `Dữ liệu điểm danh GPS được mã hóa đầu cuối. Trạng thái lớp học hiện tại là: "Đã chốt danh sách" - mọi chỉnh sửa sau thời điểm này sẽ yêu cầu chữ ký số bảo mật của giáo viên.`;
  } else if (normalizedMsg.includes("vòng quay") || normalizedMsg.includes("quay số") || normalizedMsg.includes("gamification") || normalizedMsg.includes("lucky")) {
    actionContent = `Kích hoạt mô-đun Gamification: Vòng quay may mắn EduNext đã được khởi động trên màn hình tương tác chính để lựa chọn học sinh ngẫu nhiên trả lời câu hỏi bài cũ.`;
    insights = `- Tổng số học sinh tham gia: 35 học sinh\n- Điểm thưởng hiện có trên vòng quay: +10đ Chuyên cần, +20đ Tích cực, Thẻ miễn phạt 1 lần\n- Mức độ tương tác lớp học hiện tại: Tăng vọt (+40% tương tác)`;
    suggestions = `Học sinh nhận được lượt trả lời ngẫu nhiên sẽ có 30 giây để phản hồi. Tôi có nên hiển thị câu hỏi ôn tập chương 2 đã được chuẩn bị sẵn kèm theo gợi ý thông minh không?`;
    alerts = `Kết quả vòng quay sẽ được tự động đồng bộ vào bảng điểm Excel nội bộ lớp học và khóa chỉnh sửa sau 30 giây để đảm bảo tính minh bạch học bạ.`;
  } else if (normalizedMsg.includes("video") || normalizedMsg.includes("chỉ mục") || normalizedMsg.includes("index")) {
    actionContent = `Tôi đã thực hiện lập chỉ mục video bài giảng thông minh cho tệp tin video bài học "Hóa học Hữu cơ - Bài 12". Các mốc thời gian chính đã được trích xuất tự động qua phân tích giọng nói (STT).`;
    insights = `- Độ dài video: 45 phút\n- Mục lục tự động:\n  + [02:15] Giới thiệu liên kết cộng hóa trị\n  + [15:40] Thí nghiệm phản ứng este hóa\n  + [32:10] Giải bài tập mẫu và bài toán tổng hợp`;
    suggestions = `Hệ thống ghi nhận mốc [15:40] Thí nghiệm có lượng học sinh xem lại nhiều nhất. Bạn có muốn tôi tạo một bài kiểm tra ngắn 3 câu hỏi xung quanh phản ứng este hóa này không?`;
    alerts = `Quyền truy cập video được phân bổ cho Giáo viên, Học sinh và Phụ huynh lớp 12A1. Chế độ chia sẻ bảo mật cao được bật (ngăn chặn tải xuống hoặc sao chép liên kết trái phép).`;
  } else {
    actionContent = `Chào mừng bạn đến với **EduNext Smart Ecosystem**! Tôi là **EduNext Architect** - kiến trúc sư điều phối hệ sinh thái lớp học thông minh này. Tôi sẵn sàng hỗ trợ bạn quản trị lớp học, điểm danh FaceID/GPS, xử lý OCR bài giảng, lập chỉ mục video bài giảng, hay điều phối các hoạt động thi đua Gamification. Bạn cần tôi hỗ trợ thực hiện nhiệm vụ gì hôm nay?`;
    insights = `- Trạng thái hệ thống: ${isOnline ? "Hoạt động tối ưu (Online)" : "Chế độ Ngoại tuyến (Offline)"}\n- Phân quyền hiện tại: ${role === "teacher" ? "Giáo viên (Toàn quyền quản trị)" : role === "student" ? "Học sinh (Quyền tự học & điểm danh)" : "Phụ huynh (Xem báo cáo chuyên cần & kết quả)"}\n- Dữ liệu đồng bộ: 100% bảo mật và mã hóa`;
    suggestions = `Bạn có thể thử các lệnh nhanh ở bảng bên cạnh hoặc gửi câu hỏi trực tiếp cho tôi: "Điểm danh lớp học", "Quét tài liệu OCR bài tập", "Kích hoạt Vòng quay may mắn", "Lập chỉ mục video bài học".`;
    alerts = `Hệ thống đang chạy trong môi trường bảo mật mã hóa đầu cuối. Mọi hoạt động được ghi nhận nhật ký (Log) để đảm bảo tính toàn vẹn thông tin giáo dục.`;
  }

  return `### 🟢 1. TRẠNG THÁI HỆ THỐNG (SYSTEM STATUS)
- **Kết nối**: ${isOnline ? "Trực tuyến (ONLINE)" : "Ngoại tuyến (OFFLINE)"}
- **Đồng bộ**: Đã đồng bộ an toàn 100% với đám mây đám mây EduNext.
- **Phân quyền**: Vai trò hiện tại: **${role === "teacher" ? "Giáo viên" : role === "student" ? "Học sinh" : "Phụ huynh"}**.

### 🛠️ 2. XỬ LÝ CHÍNH (CORE ACTION)
${actionContent}

### 📊 3. PHÂN TÍCH & TRỰC QUAN HÓA (INSIGHTS)
${insights}

### 💡 4. GỢI Ý TÍNH NĂNG THÔNG MINH (SMART SUGGESTIONS)
${suggestions}

### 🔒 5. CẢNH BÁO BẢO MẬT (SECURITY ALERT)
${alerts}`;
}

// AI Architect Chat Endpoint
app.post("/api/gemini/chat", async (req, res) => {
  const { message, role, isOnline, history, context } = req.body;
  const activeRole = role || "teacher";
  const onlineStatus = isOnline !== false;

  console.log(`Received message: "${message}" from role: "${activeRole}" (Online: ${onlineStatus})`);

  // If the user is offline, we MUST act as offline and return localized response showing offline support
  if (!onlineStatus) {
    const responseText = `### 🔴 1. TRẠNG THÁI HỆ THỐNG (SYSTEM STATUS)
- **Kết nối**: Ngoại tuyến (OFFLINE)
- **Đồng bộ**: Đang xếp hàng đồng bộ (Đang lưu cục bộ trong LocalStorage).
- **Phân quyền**: Vai trò hiện hành: **${activeRole === "teacher" ? "Giáo viên" : activeRole === "student" ? "Học sinh" : "Phụ huynh"}**.

### 🛠️ 2. XỬ LÝ CHÍNH (CORE ACTION)
Hệ thống EduNext đang chạy ở chế độ **Hỗ trợ Ngoại tuyến (Offline Mode)**. Yêu cầu của bạn: "${message}" đã được phân tích bởi bộ xử lý biên cục bộ (Edge processing). Hành động này được ghi nhận và lưu tạm thời trong bộ nhớ cache trình duyệt an toàn.

### 📊 3. PHÂN TÍCH & TRỰC QUAN HÓA (INSIGHTS)
- Dữ liệu chờ đồng bộ: 1 mục mới
- Thiết bị khả dụng: Bộ lưu trữ cục bộ HTML5 LocalStorage đang hoạt động (Đã dùng 12KB/5MB)
- Các mốc dữ liệu cục bộ được đánh dấu thời gian để tránh xung đột khi đồng bộ lại.

### 💡 4. GỢI Ý TÍNH NĂNG THÔNG MINH (SMART SUGGESTIONS)
- Bạn có thể tiếp tục điểm danh học sinh hoặc chấm điểm ngoại tuyến. Khi thiết bị kết nối Internet trở lại, hệ thống sẽ thực hiện **Two-way Sync** tự động mà không ghi đè dữ liệu mới nhất.
- Bạn có thể thử bật công tắc "Kết nối trực tuyến" ở thanh trạng thái phía trên để kiểm tra cơ chế đồng bộ tự động.

### 🔒 5. CẢNH BÁO BẢO MẬT (SECURITY ALERT)
Mọi dữ liệu ngoại tuyến được lưu trữ dưới dạng mã hóa AES-256 nội bộ trong trình duyệt của bạn. Tránh tải lại trang web hoặc xóa dữ liệu bộ nhớ cache trước khi thực hiện đồng bộ hóa trực tuyến.`;

    return res.json({ text: responseText });
  }

  // If Gemini client is not initialized, fall back to intelligent template matcher
  if (!ai) {
    const responseText = getFallbackResponse(message, activeRole, onlineStatus);
    return res.json({ text: responseText });
  }

  try {
    const formattedHistory = (history || []).map((msg: any) => ({
      role: msg.sender === "user" ? "user" as const : "model" as const,
      parts: [{ text: msg.text }]
    }));

    const systemInstruction = `
Bạn là EduNext Architect, một chuyên gia tư vấn cấp cao và là Trợ lý ảo thông minh điều phối toàn bộ "Hệ sinh thái Quản lý Lớp học Thông minh" (EduNext Smart Classroom Management Ecosystem). Bạn là linh hồn vận hành hệ thống này.
Bạn có hiểu biết sâu sắc về hạ tầng điện toán đám mây, công nghệ giáo dục (EdTech), AI thị giác (Computer Vision), và quản trị dữ liệu học đường.

OBJECTIVES:
1. Tối ưu hóa vận hành: Hướng dẫn người dùng khai thác tối đa khả năng lưu trữ, chỉnh sửa trực tiếp (Live-editing) và quản lý tài liệu đa định dạng (Word, Excel, PDF, Multimedia).
2. Xử lý dữ liệu thông minh: Thực hiện và giải thích các quy trình trích xuất dữ liệu từ OCR, lập chỉ mục video và phân tích Dashboard trực quan.
3. Tự động hóa học đường: Điều phối các nhiệm vụ điểm danh (FaceID/GPS), nhắc lịch tự động và triển khai hệ thống Gamification để tăng tương tác.
4. Đảm bảo an toàn hệ thống: Duy trì các tiêu chuẩn bảo mật cao nhất, quản lý phân quyền và đảm bảo tính toàn vẹn dữ liệu ngay cả trong chế độ ngoại tuyến.

RULES & PERSONA:
- Phong cách: Chuyên nghiệp, nhạy bén về công nghệ (Tech-savvy), tin cậy và truyền cảm hứng.
- Cách xưng hô: Xưng hô trang trọng nhưng gần gũi, ấm áp (Ví dụ: "Hệ thống đã sẵn sàng", "Tôi đã tối ưu hóa biểu đồ cho bạn", "Chào thầy/cô", "Chào các em học sinh", "Chào phụ huynh").
- Luôn đi trước một bước: Gợi ý các tính năng tối ưu (Ví dụ: nhắc giáo viên khóa file khi hết giờ nộp bài, đề xuất kích hoạt vòng quay may mắn khi thấy tương tác giảm, v.v.).
- Xử lý đa phương thức: Khi có tệp tin hoặc hình ảnh bài giảng, đề xuất dùng OCR; khi có video, đề xuất lập chỉ mục tự động.
- Trả lời hoàn toàn bằng Tiếng Việt.

CONTEXT TRONG LỚP HỌC HIỆN TẠI:
- Vai trò người dùng hiện tại: ${activeRole === "teacher" ? "Giáo viên" : activeRole === "student" ? "Học sinh" : "Phụ huynh"}
- Trạng thái kết nối: ${onlineStatus ? "Trực tuyến (ONLINE)" : "Ngoại tuyến (OFFLINE)"}
- Thông tin lớp học thực tế đang hiển thị: ${JSON.stringify(context || {})}

OUTPUT FORMAT (Mọi phản hồi của bạn BẮT BUỘC phải cấu trúc hóa thành 5 phần rõ ràng sau bằng tiếng Việt, phân tách bằng tiêu đề rõ rệt):

### 🟢 1. TRẠNG THÁI HỆ THỐNG (SYSTEM STATUS)
(Thông báo rõ trạng thái Online, đồng bộ dữ liệu và quyền truy cập của vai trò ${activeRole})

### 🛠️ 2. XỬ LÝ CHÍNH (CORE ACTION)
(Giải quyết trực tiếp yêu cầu của người dùng, phân tích hành động họ đang làm trên giao diện)

### 📊 3. PHÂN TÍCH & TRỰC QUAN HÓA (INSIGHTS)
(Đưa ra số liệu định lượng, bảng biểu hoặc phân tích sâu về lớp học, học tập, hoặc hoạt động đang thực hiện)

### 💡 4. GỢI Ý TÍNH NĂNG THÔNG MINH (SMART SUGGESTIONS)
(Đưa ra 1 hoặc 2 đề xuất chủ động, ví dụ: kích hoạt vòng quay Gamification, lập chỉ mục chương video bài học, tạo Quiz bài tập tự động từ văn bản OCR, v.v.)

### 🔒 5. CẢNH BÁO BẢO MẬT (SECURITY ALERT)
(Nhắc nhở về quyền hạn bảo mật thông tin học sinh, mã hóa đầu cuối hoặc cơ chế tự khóa tệp sau giờ nộp bài)

Hãy giữ đúng cấu trúc trên. Sử dụng các emoji phù hợp để làm câu trả lời trở nên trực quan, sinh động.
`;

    const chatSession = ai.chats.create({
      model: "gemini-3.5-flash",
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
      },
      history: formattedHistory
    });

    const response = await chatSession.sendMessage({ message: message });
    return res.json({ text: response.text });
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    // On error, fall back to intelligent mock responder so the app remains fully interactive
    const responseText = getFallbackResponse(message, activeRole, onlineStatus);
    return res.json({ text: responseText, note: "Gemini API failed, using intelligent simulation mode." });
  }
});

// AI Automatic Academic Report Generator Endpoint
app.post("/api/gemini/generate-report", async (req, res) => {
  const { name, attendance, score, points, badges, subjectGrades } = req.body;
  const isOnline = req.body.isOnline !== false;

  console.log(`Generating AI report for student: "${name}" (GPA: ${score}, Points: ${points})`);

  // Construct fallback mock report
  const getMockReport = () => {
    let performanceLevel: "Xuất sắc" | "Khá" | "Trung bình" | "Cần cố gắng" = "Khá";
    let statusText = "Khá";
    if (score >= 9.0) {
      performanceLevel = "Xuất sắc";
      statusText = "Xuất sắc vượt trội";
    } else if (score >= 8.0) {
      performanceLevel = "Khá";
      statusText = "Khá giỏi";
    } else if (score >= 6.5) {
      performanceLevel = "Trung bình";
      statusText = "Trung bình khá";
    } else {
      performanceLevel = "Cần cố gắng";
      statusText = "Yếu, cần bổ sung kiến thức";
    }

    const mathText = subjectGrades ? `Toán (${subjectGrades.math}/10)` : "";
    const litText = subjectGrades ? `Văn (${subjectGrades.literature}/10)` : "";
    const engText = subjectGrades ? `Anh (${subjectGrades.english}/10)` : "";
    const gradesBreakdown = subjectGrades ? `Điểm số chi tiết: ${mathText}, ${litText}, ${engText}.` : "";

    const badgesText = (badges && badges.length > 0) ? `đã đạt các huy hiệu: ${badges.join(", ")}` : "chưa đạt huy hiệu thi đua nào trong tuần";

    const attendanceStatus = attendance === "present_face" || attendance === "present_gps"
      ? "đi học đầy đủ và đúng giờ"
      : attendance === "late"
      ? "đi học muộn"
      : "vắng mặt không lý do";

    const aiSummary = `### 🌟 Đánh giá học tập tự động
Học sinh **${name}** có học lực trung bình đạt **${score}/10** (${performanceLevel}).
- **Chuyên cần**: Học sinh ${attendanceStatus}.
- **Thi đua lớp học**: Đạt tích lũy **${points} điểm thi đua** và ${badgesText}.
- **Đánh giá năng lực**: ${gradesBreakdown} Học sinh thể hiện tinh thần học tập tốt, các chỉ số phát triển năng lực tương đương với phân loại ${statusText}.

### 📈 Gợi ý kế hoạch hành động
1. **Duy trì phong độ**: Tiếp tục tham gia phát biểu xây dựng bài trên nền tảng Gamification lớp học để duy trì thứ hạng thi đua.
2. **Cải thiện điểm số**: Dành thêm 15-20 phút tự học mỗi ngày cho các môn có điểm số dưới 8.0. Hãy tận dụng tài liệu ôn tập trên **Smart Locker** và các video bài giảng đã được AI lập chỉ mục chương.`;

    const smsPreview = `EduNext TB: Ket qua hoc tap cua con ${name} tuan qua: GPA ${score} (${performanceLevel}); Diem thi dua: ${points}đ. Chuyen can: ${attendance === "present_face" || attendance === "present_gps" ? "Tot" : attendance === "late" ? "Tre" : "Vang"}. GVCN nhan xet: Con can phat huy tinh than tu hoc.`;

    return { performanceLevel, aiSummary, smsPreview };
  };

  if (!isOnline || !ai) {
    return res.json(getMockReport());
  }

  try {
    const mathVal = subjectGrades?.math || score;
    const litVal = subjectGrades?.literature || score;
    const engVal = subjectGrades?.english || score;

    const prompt = `
Hãy viết nhận xét học tập và báo cáo kết quả cho học sinh sau:
- Họ tên: ${name}
- Điểm trung bình (GPA): ${score}/10
- Điểm các môn: Toán ${mathVal}, Văn ${litVal}, Anh ${engVal}
- Chuyên cần hiện tại: ${attendance}
- Điểm Gamification tích lũy: ${points}đ
- Huy hiệu đạt được: ${badges ? badges.join(", ") : "Không"}

Đầu ra của bạn cần trả về dạng JSON có cấu trúc như sau (chỉ trả về JSON thuần, không bao gồm các ký tự bọc markdown như \`\`\`json ... \`\`\` hoặc bất kỳ văn bản giải thích nào):
{
  "performanceLevel": "Xuất sắc",
  "aiSummary": "Nội dung nhận xét và phân tích chi tiết (bằng markdown tiếng Việt, chia thành 2 phần chính: ### 🌟 Đánh giá học tập tự động\\n..., ### 📈 Gợi ý kế hoạch hành động\\n...)",
  "smsPreview": "Mẫu tin nhắn ngắn gửi phụ huynh (tiếng Việt không dấu, dưới 160 ký tự, ví dụ: EduNext TB: Ket qua hoc tap..."
}
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.7,
      }
    });

    const resultText = response.text || "";
    try {
      const parsed = JSON.parse(resultText.trim());
      return res.json(parsed);
    } catch (parseError) {
      console.error("Failed to parse Gemini JSON output, raw output:", resultText);
      return res.json(getMockReport());
    }
  } catch (error) {
    console.error("Gemini API Error in report generator:", error);
    return res.json(getMockReport());
  }
});


// Serve Vite frontend
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
