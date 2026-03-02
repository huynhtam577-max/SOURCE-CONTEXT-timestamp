import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function generateTimelineStream(
  sourceContext: string,
  srtContent: string,
  onChunk: (text: string) => void
) {
  const prompt = `
Tôi có một đoạn văn bản gốc (Source Context) và một file phụ đề (SRT).
Nhiệm vụ của bạn là khớp nội dung của file SRT với văn bản gốc và hoàn thành lại văn bản gốc theo thời gian từ file SRT.

Yêu cầu:
- Khớp Srt với Source context và hoàn thành lại Source Context theo thời gian từ Srt.
- Giữ nguyên văn phong và nội dung của Source Context, chỉ thêm mốc thời gian tương ứng từ SRT vào.
- Nếu một câu hoặc đoạn trong Source Context kéo dài qua nhiều mốc thời gian, hãy chọn mốc thời gian bắt đầu phù hợp nhất.

Output format bắt buộc:
SOURCE CONTEXT TIMELINE:
[Nội dung Source Context 1]: ([Thời gian tương ứng từ srt])
[Nội dung Source Context 2]: ([Thời gian tương ứng từ srt])
...

Source Context:
${sourceContext}

SRT:
${srtContent}
`;

  try {
    const responseStream = await ai.models.generateContentStream({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        systemInstruction: 'Bạn là một trợ lý chuyên nghiệp giúp đồng bộ hóa văn bản gốc với file phụ đề SRT.',
      },
    });

    for await (const chunk of responseStream) {
      if (chunk.text) {
        onChunk(chunk.text);
      }
    }
  } catch (error) {
    console.error('Error generating timeline:', error);
    throw error;
  }
}
