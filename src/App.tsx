import { useState, useRef, useEffect } from 'react';
import { Send, Paperclip, FileText, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { generateTimelineStream } from './services/gemini';

type Message = {
  id: string;
  role: 'app' | 'user';
  type: 'text' | 'file';
  content: string;
  fileName?: string;
};

export default function App() {
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'app',
      type: 'text',
      content: 'Cho tôi file Source Context của bạn?',
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [sourceContext, setSourceContext] = useState('');
  const [srtContent, setSrtContent] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      handleUserInput(content, file.name);
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    handleUserInput(inputText);
    setInputText('');
  };

  const handleUserInput = async (content: string, fileName?: string) => {
    if (step === 0) {
      setSourceContext(content);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: 'user',
          type: fileName ? 'file' : 'text',
          content: fileName ? `Đã tải lên file: ${fileName}` : content,
          fileName,
        },
        {
          id: (Date.now() + 1).toString(),
          role: 'app',
          type: 'text',
          content: 'Ok. Tôi đã nhận được Source Context. Tiếp theo hãy cung cấp file SRT cho tôi.',
        },
      ]);
      setStep(1);
    } else if (step === 1) {
      setSrtContent(content);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: 'user',
          type: fileName ? 'file' : 'text',
          content: fileName ? `Đã tải lên file: ${fileName}` : content,
          fileName,
        },
        {
          id: (Date.now() + 1).toString(),
          role: 'app',
          type: 'text',
          content: 'Ok, cảm ơn bạn, tôi đã nhận đủ Source Context và SRT. Bây giờ tôi sẽ tiến hành tạo SOURCE CONTEXT TIMELINE...',
        },
      ]);
      setStep(2);
      
      // Start processing
      try {
        let fullResponse = '';
        const responseId = (Date.now() + 2).toString();
        
        setMessages((prev) => [
          ...prev,
          {
            id: responseId,
            role: 'app',
            type: 'text',
            content: '',
          },
        ]);

        await generateTimelineStream(sourceContext || content, content, (chunk) => {
          fullResponse += chunk;
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === responseId ? { ...msg, content: fullResponse } : msg
            )
          );
        });
        setStep(3);
      } catch (error) {
        console.error(error);
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            role: 'app',
            type: 'text',
            content: 'Đã có lỗi xảy ra trong quá trình xử lý. Vui lòng thử lại.',
          },
        ]);
        setStep(1); // Allow retry
      }
    }
  };

  return (
    <div className="flex flex-col h-screen bg-zinc-50 font-sans">
      {/* Header */}
      <header className="bg-white border-b border-zinc-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-sm">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-zinc-900 leading-tight">SRT Context Matcher</h1>
            <p className="text-xs text-zinc-500 font-medium">Đồng bộ văn bản với phụ đề</p>
          </div>
        </div>
      </header>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
        <div className="max-w-3xl mx-auto space-y-6">
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] md:max-w-[75%] rounded-2xl px-5 py-3.5 shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-sm'
                      : 'bg-white border border-zinc-200 text-zinc-800 rounded-bl-sm'
                  }`}
                >
                  {msg.type === 'file' ? (
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-white/20 rounded-lg">
                        <FileText className="w-5 h-5" />
                      </div>
                      <span className="font-medium text-sm">{msg.fileName}</span>
                    </div>
                  ) : (
                    <div className={`text-[15px] leading-relaxed ${msg.role === 'app' ? 'markdown-body' : ''}`}>
                      {msg.role === 'app' && msg.id !== '1' && msg.id !== '2' && msg.id !== '3' && msg.content.length > 100 ? (
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {msg.content}
                        </ReactMarkdown>
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      )}
                      {msg.role === 'app' && step === 2 && msg.id === messages[messages.length - 1].id && !msg.content && (
                        <div className="flex items-center gap-2 text-zinc-500 mt-2">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span className="text-sm">Đang xử lý...</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Input Area */}
      <footer className="bg-white border-t border-zinc-200 p-4 md:p-6">
        <div className="max-w-3xl mx-auto">
          <form
            onSubmit={handleTextSubmit}
            className="flex items-end gap-3 bg-zinc-50 border border-zinc-200 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all"
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              className="hidden"
              accept=".txt,.srt"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={step === 2 || step === 3}
              className="p-3 text-zinc-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="Tải lên file"
            >
              <Paperclip className="w-5 h-5" />
            </button>
            
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                step === 0
                  ? 'Dán nội dung Source Context vào đây...'
                  : step === 1
                  ? 'Dán nội dung SRT vào đây...'
                  : step === 2
                  ? 'Đang xử lý...'
                  : 'Đã hoàn thành'
              }
              disabled={step === 2 || step === 3}
              className="flex-1 max-h-32 min-h-[44px] bg-transparent border-none focus:ring-0 resize-none py-3 px-2 text-[15px] text-zinc-800 placeholder:text-zinc-400 disabled:opacity-50 disabled:cursor-not-allowed"
              rows={1}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleTextSubmit(e);
                }
              }}
            />
            
            <button
              type="submit"
              disabled={!inputText.trim() || step === 2 || step === 3}
              className="p-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {step === 2 ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Send className="w-5 h-5" />
              )}
            </button>
          </form>
          <div className="mt-3 text-center">
            <p className="text-xs text-zinc-400">
              Hỗ trợ dán văn bản trực tiếp hoặc tải lên file (.txt, .srt)
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
