/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, 
  Music, 
  Video, 
  Download, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  ArrowLeft,
  ArrowRight,
  Maximize,
  Play, 
  CheckCircle2,
  Loader2,
  Image as ImageIcon,
  Plus,
  Type,
  Sparkles,
  Layout,
  Youtube,
  Globe
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ImageItem {
  id: string;
  type: 'image';
  file: File;
  previewUrl: string;
}

interface TextItem {
  id: string;
  type: 'text';
  content: string;
  bgColor: string;
  textColor: string;
  animation: 'none' | 'typewriter' | 'slide-up' | 'slide-left' | 'slide-right' | 'zoom-in' | 'fade-in';
}

type SlideItem = ImageItem | TextItem;

const PRESET_COLORS = [
  { bg: '#2563eb', text: '#ffffff' }, // Blue
  { bg: '#db2777', text: '#ffffff' }, // Pink
  { bg: '#059669', text: '#ffffff' }, // Green
  { bg: '#7c3aed', text: '#ffffff' }, // Purple
  { bg: '#ea580c', text: '#ffffff' }, // Orange
  { bg: '#111827', text: '#ffffff' }, // Dark
];

const ANIMATIONS = [
  { id: 'none', label: 'Static', icon: ImageIcon },
  { id: 'typewriter', label: 'Typewriter', icon: Type },
  { id: 'slide-up', label: 'Slide Up', icon: ArrowUp },
  { id: 'slide-left', label: 'Slide Left', icon: ArrowLeft },
  { id: 'slide-right', label: 'Slide Right', icon: ArrowRight },
  { id: 'zoom-in', label: 'Zoom In', icon: Maximize },
  { id: 'fade-in', label: 'Fade In', icon: Sparkles },
];

export default function App() {
  const [mode, setMode] = useState<'images' | 'text'>('images');
  const [slides, setSlides] = useState<SlideItem[]>([]);
  const [transitionType, setTransitionType] = useState<'none' | 'crossfade' | 'slide-over'>('crossfade');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  // Clean up preview URLs
  useEffect(() => {
    return () => {
      slides.forEach(slide => {
        if (slide.type === 'image') URL.revokeObjectURL(slide.previewUrl);
      });
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [slides, videoUrl]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const newSlides: ImageItem[] = Array.from(files as FileList).map((file: File) => ({
      id: Math.random().toString(36).substr(2, 9),
      type: 'image',
      file,
      previewUrl: URL.createObjectURL(file)
    }));

    setSlides(prev => [...prev, ...newSlides]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const addTextSlide = () => {
    const newSlide: TextItem = {
      id: Math.random().toString(36).substr(2, 9),
      type: 'text',
      content: 'Your text here...',
      bgColor: PRESET_COLORS[0].bg,
      textColor: PRESET_COLORS[0].text,
      animation: 'none',
    };
    setSlides(prev => [...prev, newSlide]);
  };

  const updateTextSlide = (id: string, updates: Partial<TextItem>) => {
    setSlides(prev => prev.map(s => s.id === id ? { ...s, ...updates } as TextItem : s));
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAudioFile(file);
    }
  };

  const removeSlide = (id: string) => {
    setSlides(prev => {
      const filtered = prev.filter(s => s.id !== id);
      const removed = prev.find(s => s.id === id);
      if (removed && removed.type === 'image') URL.revokeObjectURL(removed.previewUrl);
      return filtered;
    });
  };

  const moveSlide = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === slides.length - 1) return;

    const newSlides = [...slides];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    [newSlides[index], newSlides[targetIndex]] = [newSlides[targetIndex], newSlides[index]];
    setSlides(newSlides);
  };

  const createVideo = async () => {
    if (slides.length === 0) {
      setError("Please add at least one slide (image or text).");
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    setError(null);
    setVideoUrl(null);

    try {
      const canvas = canvasRef.current;
      if (!canvas) throw new Error("Canvas not found");

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) throw new Error("Could not get canvas context");

      canvas.width = 1280;
      canvas.height = 720;

      const frameRate = 30;
      const framesPerSlide = 3 * frameRate; // 3 seconds
      const transitionFrames = transitionType === 'none' ? 0 : 15; // 0.5s transition
      
      const totalFrames = slides.length * framesPerSlide - (slides.length - 1) * transitionFrames;
      
      // Pre-load all images
      const imageMap = new Map<string, HTMLImageElement>();
      for (const slide of slides) {
        if (slide.type === 'image') {
          const img = new Image();
          img.src = slide.previewUrl;
          await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
          });
          imageMap.set(slide.id, img);
        }
      }

      const stream = canvas.captureStream(frameRate);
      
      let audioStream: MediaStream | null = null;
      if (audioFile) {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const audioBuffer = await audioFile.arrayBuffer();
        const decodedBuffer = await audioCtx.decodeAudioData(audioBuffer);
        
        const source = audioCtx.createBufferSource();
        source.buffer = decodedBuffer;
        
        const destination = audioCtx.createMediaStreamDestination();
        source.connect(destination);
        audioStream = destination.stream;
        source.start(0);
      }

      const combinedStream = new MediaStream([...stream.getTracks()]);
      if (audioStream) {
        audioStream.getAudioTracks().forEach(track => combinedStream.addTrack(track));
      }

      const mediaRecorder = new MediaRecorder(combinedStream, {
        mimeType: 'video/webm;codecs=vp9',
        videoBitsPerSecond: 5000000
      });

      const chunks: Blob[] = [];
      mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
      
      const recordingPromise = new Promise<string>((resolve) => {
        mediaRecorder.onstop = () => {
          const blob = new Blob(chunks, { type: 'video/webm' });
          resolve(URL.createObjectURL(blob));
        };
      });

      mediaRecorder.start();

      const drawSlideContent = (slide: SlideItem, slideProgress: number, alpha: number = 1, xOffset: number = 0) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(xOffset, 0);

        if (slide.type === 'image') {
          const img = imageMap.get(slide.id);
          if (img) {
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
            const x = (canvas.width / 2) - (img.width / 2) * scale;
            const y = (canvas.height / 2) - (img.height / 2) * scale;
            ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
          }
        } else if (slide.type === 'text') {
          ctx.fillStyle = slide.bgColor;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          
          ctx.save();
          ctx.translate(canvas.width / 2, canvas.height / 2);
          
          ctx.fillStyle = slide.textColor;
          ctx.font = 'bold 60px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          
          let contentToRender = slide.content;
          let yOffset = 0;
          let textXOffset = 0;
          let textScale = 1;
          let textAlpha = 1;

          if (slide.animation === 'typewriter') {
            const charCount = Math.floor(slide.content.length * Math.min(slideProgress * 1.5, 1));
            contentToRender = slide.content.substring(0, charCount);
          } else if (slide.animation === 'slide-up') {
            yOffset = (1 - Math.min(slideProgress * 4, 1)) * 100;
            textAlpha = Math.min(slideProgress * 4, 1);
          } else if (slide.animation === 'slide-left') {
            textXOffset = -(1 - Math.min(slideProgress * 4, 1)) * 200;
            textAlpha = Math.min(slideProgress * 4, 1);
          } else if (slide.animation === 'slide-right') {
            textXOffset = (1 - Math.min(slideProgress * 4, 1)) * 200;
            textAlpha = Math.min(slideProgress * 4, 1);
          } else if (slide.animation === 'zoom-in') {
            textScale = 0.5 + Math.min(slideProgress * 4, 1) * 0.5;
            textAlpha = Math.min(slideProgress * 4, 1);
          } else if (slide.animation === 'fade-in') {
            textAlpha = Math.min(slideProgress * 3, 1);
          }

          ctx.globalAlpha = textAlpha * alpha;
          ctx.translate(textXOffset, yOffset);
          ctx.scale(textScale, textScale);

          const words = contentToRender.split(' ');
          let line = '';
          const lines = [];
          const maxWidth = canvas.width * 0.8;
          
          for (let n = 0; n < words.length; n++) {
            const testLine = line + words[n] + ' ';
            const metrics = ctx.measureText(testLine);
            if (metrics.width > maxWidth && n > 0) {
              lines.push(line);
              line = words[n] + ' ';
            } else {
              line = testLine;
            }
          }
          lines.push(line);
          
          const lineHeight = 70;
          const startY = -((lines.length - 1) * lineHeight / 2);
          
          lines.forEach((l, idx) => {
            ctx.fillText(l.trim(), 0, startY + (idx * lineHeight));
          });
          
          ctx.restore();
        }
        ctx.restore();
      };

      for (let f = 0; f < totalFrames; f++) {
        // Clear canvas
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Find active slides
        for (let i = 0; i < slides.length; i++) {
          const slideStart = i * (framesPerSlide - transitionFrames);
          const slideEnd = slideStart + framesPerSlide;

          if (f >= slideStart && f < slideEnd) {
            const slideFrame = f - slideStart;
            const slideProgress = slideFrame / framesPerSlide;
            
            let alpha = 1;
            let xOffset = 0;

            // Handle transitions
            const isTransitioningIn = i > 0 && f < slideStart + transitionFrames;
            const isTransitioningOut = i < slides.length - 1 && f >= slideEnd - transitionFrames;

            if (isTransitioningIn) {
              const transProgress = (f - slideStart) / transitionFrames;
              if (transitionType === 'crossfade') {
                alpha = transProgress;
              } else if (transitionType === 'slide-over') {
                xOffset = (1 - transProgress) * canvas.width;
              }
            } else if (isTransitioningOut) {
              const transProgress = (f - (slideEnd - transitionFrames)) / transitionFrames;
              if (transitionType === 'crossfade') {
                alpha = 1 - transProgress;
              } else if (transitionType === 'slide-over') {
                // Current slide stays put, next one slides over it
                alpha = 1; 
              }
            }

            drawSlideContent(slides[i], slideProgress, alpha, xOffset);
          }
        }

        await new Promise(r => setTimeout(r, 1000 / frameRate));
        setProgress(Math.round((f / totalFrames) * 100));
      }

      mediaRecorder.stop();
      const url = await recordingPromise;
      setVideoUrl(url);
      setProgress(100);
    } catch (err) {
      console.error(err);
      setError("Failed to create video. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-12">
      {/* Header */}
      <header className="bg-blue-600 text-white py-6 px-4 shadow-lg sticky top-0 z-50">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-xl backdrop-blur-sm">
              <Video className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">Mr BH Image to Video Converter</h1>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 mt-8 space-y-8">
        {/* Ad Placeholder */}
        <div className="bg-slate-100 border border-slate-200 rounded-2xl p-4 text-center text-slate-400 text-xs font-medium">
          ADVERTISEMENT
        </div>

        {/* Marketing Copy Section */}
        <section className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl p-8 text-white shadow-xl relative overflow-hidden">
          <div className="relative z-10 space-y-4">
            <div className="inline-flex items-center gap-2 bg-white/20 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" />
              New Feature
            </div>
            <h2 className="text-3xl font-black leading-tight">Turn Your Words Into Videos Instantly!</h2>
            <p className="text-blue-100 text-sm leading-relaxed">
              With Mr BH Image to Video Converter, you don’t just convert images—you can also write your own text (like captions, quotes, or stories) and watch it automatically turn into a video!
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              {['Write', 'Style', 'Convert', 'Share'].map(tag => (
                <span key={tag} className="bg-white/10 px-3 py-1 rounded-lg text-xs font-medium border border-white/10">
                  {tag}
                </span>
              ))}
            </div>
          </div>
          <div className="absolute -right-12 -bottom-12 w-48 h-48 bg-white/10 rounded-full blur-3xl" />
        </section>

        {/* Mode Toggle */}
        <div className="flex bg-white p-1.5 rounded-2xl shadow-sm border border-slate-200">
          <button 
            onClick={() => setMode('images')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all ${
              mode === 'images' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            Images
          </button>
          <button 
            onClick={() => setMode('text')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all ${
              mode === 'text' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <Type className="w-4 h-4" />
            Text
          </button>
        </div>

        {/* Content Section */}
        <section className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              {mode === 'images' ? (
                <><ImageIcon className="w-5 h-5 text-blue-600" /> Images ({slides.filter(s => s.type === 'image').length})</>
              ) : (
                <><Type className="w-5 h-5 text-blue-600" /> Text Slides ({slides.filter(s => s.type === 'text').length})</>
              )}
            </h2>
            
            {mode === 'images' ? (
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-full text-sm font-medium flex items-center gap-2 transition-all active:scale-95 shadow-md shadow-blue-200"
              >
                <Plus className="w-4 h-4" />
                Add Images
              </button>
            ) : (
              <button 
                onClick={addTextSlide}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-full text-sm font-medium flex items-center gap-2 transition-all active:scale-95 shadow-md shadow-blue-200"
              >
                <Plus className="w-4 h-4" />
                Add Text Slide
              </button>
            )}
            
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleImageUpload} 
              multiple 
              accept="image/*" 
              className="hidden" 
            />
          </div>

          <div className="space-y-4">
            <AnimatePresence initial={false}>
              {slides.length === 0 ? (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="border-2 border-dashed border-slate-200 rounded-2xl py-12 flex flex-col items-center justify-center text-slate-400 gap-2"
                >
                  <Layout className="w-8 h-8 opacity-50" />
                  <p className="text-sm">No slides added yet</p>
                </motion.div>
              ) : (
                slides.map((slide, index) => (
                  <motion.div 
                    key={slide.id}
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-4"
                  >
                    <div className="flex items-center gap-4">
                      {slide.type === 'image' ? (
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-200 flex-shrink-0 shadow-inner">
                          <img src={slide.previewUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        </div>
                      ) : (
                        <div 
                          className="w-16 h-16 rounded-xl flex items-center justify-center flex-shrink-0 shadow-inner overflow-hidden text-[10px] p-1 text-center font-bold"
                          style={{ backgroundColor: slide.bgColor, color: slide.textColor }}
                        >
                          {slide.content.substring(0, 20)}...
                        </div>
                      )}
                      
                      <div className="flex-grow min-w-0">
                        <p className="text-sm font-bold truncate text-slate-700">
                          {slide.type === 'image' ? slide.file.name : 'Text Slide'}
                        </p>
                        <p className="text-xs text-slate-400">Slide {index + 1}</p>
                      </div>

                      <div className="flex items-center gap-1">
                        <button 
                          onClick={() => moveSlide(index, 'up')}
                          disabled={index === 0}
                          className="p-2 text-slate-400 hover:text-blue-600 disabled:opacity-30 transition-colors"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => moveSlide(index, 'down')}
                          disabled={index === slides.length - 1}
                          className="p-2 text-slate-400 hover:text-blue-600 disabled:opacity-30 transition-colors"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => removeSlide(slide.id)}
                          className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {slide.type === 'text' && (
                      <div className="space-y-3 pt-2 border-t border-slate-200">
                        <textarea 
                          value={slide.content}
                          onChange={(e) => updateTextSlide(slide.id, { content: e.target.value })}
                          className="w-full bg-white border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-none h-20"
                          placeholder="Enter your text here..."
                        />
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                          {PRESET_COLORS.map((color, i) => (
                            <button 
                              key={i}
                              onClick={() => updateTextSlide(slide.id, { bgColor: color.bg, textColor: color.text })}
                              className={`w-8 h-8 rounded-full flex-shrink-0 border-2 transition-all ${
                                slide.bgColor === color.bg ? 'border-blue-600 scale-110' : 'border-transparent'
                              }`}
                              style={{ backgroundColor: color.bg }}
                            />
                          ))}
                        </div>
                        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1">
                          {ANIMATIONS.map((anim) => (
                            <button 
                              key={anim.id}
                              onClick={() => updateTextSlide(slide.id, { animation: anim.id as any })}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border-2 flex-shrink-0 ${
                                slide.animation === anim.id 
                                  ? 'bg-blue-600 border-blue-600 text-white shadow-md' 
                                  : 'bg-white border-slate-200 text-slate-500 hover:border-blue-300'
                              }`}
                            >
                              <anim.icon className="w-3 h-3" />
                              {anim.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* Audio Section */}
        <section className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-600" />
              Slide Transition
            </h2>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['none', 'crossfade', 'slide-over'] as const).map((type) => (
              <button
                key={type}
                onClick={() => setTransitionType(type)}
                className={`py-2 px-3 rounded-xl text-xs font-bold border-2 transition-all capitalize ${
                  transitionType === type
                    ? 'bg-blue-600 border-blue-600 text-white shadow-md'
                    : 'bg-white border-slate-100 text-slate-500 hover:border-blue-200'
                }`}
              >
                {type.replace('-', ' ')}
              </button>
            ))}
          </div>
        </section>

        {/* Audio Section */}
        <section className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Music className="w-5 h-5 text-blue-600" />
              Background Music
            </h2>
          </div>
          
          <div 
            onClick={() => audioInputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center transition-all ${
              audioFile ? 'border-blue-200 bg-blue-50' : 'border-slate-200 hover:border-blue-300'
            }`}
          >
            <input 
              type="file" 
              ref={audioInputRef} 
              onChange={handleAudioUpload} 
              accept="audio/*" 
              className="hidden" 
            />
            {audioFile ? (
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-3 text-blue-700">
                  <Music className="w-6 h-6" />
                  <div className="text-left">
                    <p className="text-sm font-semibold truncate max-w-[150px]">{audioFile.name}</p>
                    <p className="text-xs opacity-70">Click to change music</p>
                  </div>
                </div>
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setAudioFile(null);
                  }}
                  className="p-2 text-blue-400 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div className="text-center text-slate-400">
                <Plus className="w-6 h-6 mx-auto mb-2 opacity-50" />
                <p className="text-sm font-medium">Add Music (Optional)</p>
              </div>
            )}
          </div>
        </section>

        {/* Action Section */}
        <section className="space-y-4">
          {!videoUrl && !isProcessing && (
            <button 
              onClick={createVideo}
              disabled={slides.length === 0}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white py-4 rounded-2xl font-bold text-lg shadow-xl shadow-blue-200 transition-all active:scale-[0.98] flex items-center justify-center gap-3"
            >
              <Video className="w-6 h-6" />
              Create Video Slideshow
            </button>
          )}

          {isProcessing && (
            <div className="bg-white rounded-3xl p-8 shadow-lg border border-slate-200 text-center space-y-6">
              <div className="relative w-20 h-20 mx-auto">
                <Loader2 className="w-20 h-20 text-blue-600 animate-spin opacity-20" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-lg font-bold text-blue-600">{progress}%</span>
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold">Creating your video...</h3>
                <p className="text-slate-500 text-sm">Please keep this tab open</p>
              </div>
              <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                <motion.div 
                  className="h-full bg-blue-600"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {videoUrl && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-3xl p-6 shadow-lg border border-slate-200 space-y-6"
            >
              <div className="flex items-center gap-2 text-emerald-600 font-bold mb-2">
                <CheckCircle2 className="w-5 h-5" />
                Video Ready!
              </div>
              
              <div className="aspect-video bg-black rounded-2xl overflow-hidden shadow-inner">
                <video src={videoUrl} controls className="w-full h-full" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <a 
                  href={videoUrl} 
                  download="mr-bh-slideshow.webm"
                  className="bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-200 transition-all active:scale-95"
                >
                  <Download className="w-5 h-5" />
                  Download
                </a>
                <button 
                  onClick={() => {
                    setVideoUrl(null);
                    setProgress(0);
                  }}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-95"
                >
                  <Plus className="w-5 h-5" />
                  Create New
                </button>
              </div>
            </motion.div>
          )}

          {error && (
            <div className="bg-red-50 text-red-600 p-4 rounded-2xl text-sm font-medium border border-red-100">
              {error}
            </div>
          )}
        </section>
      </main>

      {/* Hidden Canvas for Processing */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Footer */}
      <footer className="mt-12 text-center px-4 space-y-4">
        <div className="flex flex-col items-center gap-4">
          <p className="text-slate-500 font-bold text-sm">Check out more of my work:</p>
          <div className="flex flex-wrap justify-center gap-4">
            <a 
              href="https://www.youtube.com/@MrBHGaming" 
              target="_blank" 
              rel="noopener noreferrer"
              className="flex items-center gap-2 bg-red-50 text-red-600 px-4 py-2 rounded-xl text-sm font-bold border border-red-100 hover:bg-red-100 transition-all"
            >
              <Youtube className="w-4 h-4" />
              YouTube Channel
            </a>
            <a 
              href="https://mrbhaffiliate.blogspot.com" 
              target="_blank" 
              rel="noopener noreferrer"
              className="flex items-center gap-2 bg-orange-50 text-orange-600 px-4 py-2 rounded-xl text-sm font-bold border border-orange-100 hover:bg-orange-100 transition-all"
            >
              <Globe className="w-4 h-4" />
              Blogger Website
            </a>
          </div>
        </div>
        <div className="text-slate-400 text-xs pt-4 border-t border-slate-200">
          <p>© 2026 Mr BH Image to Video Converter. All rights reserved.</p>
          <p className="mt-1">Built with modern web technologies for the best mobile experience.</p>
        </div>
      </footer>
    </div>
  );
}
