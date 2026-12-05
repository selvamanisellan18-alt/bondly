import { useRef, useState } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { Eraser, Check, PenTool, Upload } from 'lucide-react';

export default function SignaturePadBox({ label, value, onChange, height = 140 }) {
  const sigRef = useRef(null);
  const fileInputRef = useRef(null);
  const [mode, setMode] = useState('draw'); // 'draw' | 'upload'
  const [uploadError, setUploadError] = useState('');

  const handleEnd = () => {
    if (sigRef.current && !sigRef.current.isEmpty()) {
      onChange(sigRef.current.toDataURL('image/png'));
    }
  };

  const handleClear = () => {
    if (sigRef.current) {
      sigRef.current.clear();
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setUploadError('');
    onChange('');
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (PNG or JPG).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 600;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onChange(canvas.toDataURL('image/png'));
      };
      img.onerror = () => setUploadError('Could not load the selected image.');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-sm font-medium text-stone-700">{label}</label>
        <div className="flex items-center gap-2">
          {value && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              <Check className="w-3 h-3" /> Captured
            </span>
          )}

          {/* Mode Toggle: Draw or Upload */}
          <div className="inline-flex bg-stone-100 p-1 rounded-xl border border-stone-200 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode('draw')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all ${
                mode === 'draw' ? 'btn-brand shadow-2xs' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              Draw
            </button>
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all ${
                mode === 'upload' ? 'btn-brand shadow-2xs' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Upload
            </button>
          </div>

          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-red-600 bg-white hover:bg-red-50 border border-stone-200 hover:border-red-200 px-3 py-1.5 rounded-xl transition-colors"
          >
            <Eraser className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>

      {mode === 'draw' ? (
        <div className="relative rounded-2xl border-2 border-dashed border-stone-300 bg-white overflow-hidden">
          <SignatureCanvas
            ref={sigRef}
            penColor="#0f172a"
            onEnd={handleEnd}
            canvasProps={{
              className: 'w-full cursor-crosshair touch-none',
              style: { height: `${height}px` },
            }}
          />
          {!value && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-stone-400">
              Sign here using finger or mouse
            </div>
          )}
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="cursor-pointer rounded-xl border border-dashed border-stone-300 hover:border-stone-400 bg-stone-50/70 p-4 flex flex-col items-center justify-center gap-1.5 transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            className="btn-brand inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shadow-2xs"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            Upload Signature
          </button>
          <span className="text-[11px] text-stone-400">PNG or JPG</span>
          {uploadError && <p className="text-xs text-red-600 font-medium">{uploadError}</p>}
        </div>
      )}

      {value && (
        <div className="flex items-center gap-3 text-xs text-stone-500 bg-stone-50 border border-stone-200/80 rounded-xl px-3.5 py-2">
          <span className="font-medium text-stone-600">Saved signature preview:</span>
          <img
            src={value}
            alt="Signature preview"
            className="h-9 border border-stone-200 rounded-lg bg-white px-2 object-contain"
          />
        </div>
      )}
    </div>
  );
}
