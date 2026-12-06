import { useCallback, useEffect, useRef, useState } from 'react';
import { getEffectiveApiKey, transcribeAudioForOms } from './aiService';

interface UseVoiceInputOptions {
  lang?: string;
  onTranscript: (text: string, isFinal: boolean) => void;
}

export function useVoiceInput({ lang = 'ar-SA', onTranscript }: UseVoiceInputOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const maxTimerRef = useRef<number | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const cleanupMedia = useCallback(() => {
    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(t => {
        try {
          t.stop();
        } catch {}
      });
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    } else {
      cleanupMedia();
      setIsRecording(false);
    }
  }, [cleanupMedia]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort?.();
      } catch {}
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      cleanupMedia();
    };
  }, [cleanupMedia]);

  const startMediaRecorder = useCallback(async () => {
    if (!getEffectiveApiKey()) {
      setVoiceError('لتفعيل التسجيل الصوتي الذكي في هذه البيئة، يرجى إضافة مفتاح Google Gemini API المجاني من صفحة الإعدادات.');
      setIsRecording(false);
      return;
    }

    if (!navigator?.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceError('المتصفح الحالي لا يدعم الوصول للميكروفون. يرجى الكتابة نصياً أو استخدام متصفح Chrome / Edge.');
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeCandidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus'
      ];
      const supportedMime = mimeCandidates.find(m => MediaRecorder.isTypeSupported?.(m)) || '';
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e: BlobEvent) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onerror = () => {
        cleanupMedia();
        setIsRecording(false);
        setVoiceError('تعذر تسجيل الصوت من الميكروفون. تأكد من توصيل الميكروفون وصلاحية الوصول.');
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || supportedMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        cleanupMedia();
        setIsRecording(false);

        if (blob.size < 300) {
          setVoiceError('التسجيل الصوتي قصير جداً. اضغط على الزر وتحدث بوضوح ثم اضغط إيقاف.');
          return;
        }

        setIsTranscribing(true);
        try {
          const base64Audio: string = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('فشل قراءة التسجيل الصوتي'));
            reader.readAsDataURL(blob);
          });
          const transcript = await transcribeAudioForOms(base64Audio, mimeType.split(';')[0] || 'audio/webm');
          if (transcript) {
            onTranscriptRef.current(transcript, true);
          } else {
            setVoiceError('لم يتم التعرّف على كلام واضح في التسجيل. حاول التحدث بالقرب من الميكروفون.');
          }
        } catch (err: any) {
          setVoiceError(err?.message || 'فشل تحويل الصوت إلى نص.');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start(250);
      setIsRecording(true);
      maxTimerRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
      }, 45000);
    } catch (err: any) {
      cleanupMedia();
      setIsRecording(false);
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setVoiceError('تم رفض صلاحية الميكروفون. اسمح للموقع/البرنامج باستخدام الميكروفون من الأعلى ثم حاول مجدداً.');
      } else if (err?.name === 'NotFoundError') {
        setVoiceError('لم يتم العثور على ميكروفون متصل بهذا الجهاز.');
      } else {
        setVoiceError('تعذر تشغيل الميكروفون: ' + (err?.message || 'خطأ غير متوقع'));
      }
    }
  }, [cleanupMedia]);

  const startSpeechRecognition = useCallback(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      void startMediaRecorder();
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    let handledError = false;
    recognition.onstart = () => setIsRecording(true);
    recognition.onend = () => {
      if (!handledError) {
        setIsRecording(false);
      }
      recognitionRef.current = null;
    };

    recognition.onerror = (event: any) => {
      const code = event?.error || '';
      recognitionRef.current = null;
      if ((code === 'network' || code === 'language-not-supported' || code === 'service-not-allowed') && getEffectiveApiKey()) {
        handledError = true;
        void startMediaRecorder();
        return;
      }
      setIsRecording(false);
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setVoiceError('يرجى السماح بصلاحية الميكروفون من إعدادات المتصفح ثم الضغط مجدداً.');
      } else if (code === 'no-speech') {
        setVoiceError('لم يتم سماع صوت. يرجى التحدث مباشرة بعد الضغط على الزر.');
      } else if (code === 'audio-capture') {
        setVoiceError('لم يتم العثور على ميكروفون فعال على الجهاز.');
      } else if (code === 'network') {
        setVoiceError('خدمة التعرّف المباشر في المتصفح غير متاحة هنا؛ أضف مفتاح Gemini المجاني بالإعدادات لتفعيل التسجيل الصوتي الذكي.');
      } else if (code !== 'aborted') {
        setVoiceError(`تعذر الإدخال الصوتي (${code || 'خطأ غير معروف'}).`);
      }
    };

    recognition.onresult = (event: any) => {
      const speechText = event?.results?.[0]?.[0]?.transcript || '';
      if (speechText.trim()) {
        onTranscriptRef.current(speechText.trim(), true);
      }
      setIsRecording(false);
    };

    try {
      recognition.start();
    } catch {
      void startMediaRecorder();
    }
  }, [lang, startMediaRecorder]);

  const toggleRecording = useCallback(() => {
    setVoiceError(null);
    if (isRecording) {
      stopRecording();
      return;
    }
    if (isTranscribing) return;

    const isElectronDesktop = typeof window !== 'undefined' && Boolean((window as any).omsDesktop);
    const hasSpeechApi = typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);

    if (isElectronDesktop || !hasSpeechApi) {
      void startMediaRecorder();
    } else {
      startSpeechRecognition();
    }
  }, [isRecording, isTranscribing, stopRecording, startMediaRecorder, startSpeechRecognition]);

  return {
    isRecording,
    isTranscribing,
    voiceError,
    clearVoiceError: () => setVoiceError(null),
    toggleRecording,
    stopRecording
  };
}
