import React, { useState, useRef, useEffect } from 'react';
import {
  Trash2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Loader2,
  Image as ImageIcon,
  RotateCcw,
  Copy,
  Upload,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  DISPLAY_W,
  DISPLAY_H,
  CERT_FONTS,
  CERT_FONT_LABELS,
  CERT_PLACEHOLDERS,
  resolveCertPlaceholders,
} from '../utils/certCanvasUtils';
import { uploadCertificateAsset } from '../firebase/storageService';
import { useToast } from '../context/ToastContext';

const genId = () => Math.random().toString(36).slice(2, 10);

const CertCanvasElement = ({ el, selected, onSelect, onDragEnd, scale, sampleData, settings }) => {
  const ref = useRef(null);
  const dragRef = useRef(null);

  const onMouseDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onSelect(el.id);
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: el.x, origY: el.y };
    const move = (ev) => {
      if (!dragRef.current) return;
      const dx = ((ev.clientX - dragRef.current.startX) / (DISPLAY_W * scale)) * 100;
      const dy = ((ev.clientY - dragRef.current.startY) / (DISPLAY_H * scale)) * 100;
      onDragEnd(el.id, {
        x: Math.round(Math.max(0, Math.min(94, dragRef.current.origX + dx)) * 10) / 10,
        y: Math.round(Math.max(0, Math.min(94, dragRef.current.origY + dy)) * 10) / 10,
      });
    };
    const up = () => {
      dragRef.current = null;
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
    };
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
  };

  const onResizeStart = (e, direction) => {
    e.preventDefault();
    e.stopPropagation();

    let origWidth = Number(el.width) || 50;
    if (typeof el.width === 'string' && el.width.includes('px')) {
      origWidth = (parseFloat(el.width) / DISPLAY_W) * 100;
    } else if (typeof el.width === 'string' && el.width.includes('%')) {
      origWidth = parseFloat(el.width) || 50;
    }

    let origHeight = Number(el.height) || 0;
    if (typeof el.height === 'string' && el.height.includes('px')) {
      origHeight = (parseFloat(el.height) / DISPLAY_H) * 100;
    } else if (typeof el.height === 'string' && el.height.includes('%')) {
      origHeight = parseFloat(el.height) || 0;
    } else if (!origHeight && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      origHeight = ((rect.height / scale) / DISPLAY_H) * 100;
    }

    const startX = e.clientX;
    const startY = e.clientY;

    const onMouseMove = (ev) => {
      const dx = ((ev.clientX - startX) / (DISPLAY_W * scale)) * 100;
      const dy = ((ev.clientY - startY) / (DISPLAY_H * scale)) * 100;
      const changes = {};
      if (direction === 'e' || direction === 'se') {
        changes.width = Math.round(Math.max(5, Math.min(100, origWidth + dx)) * 10) / 10;
      }
      if (direction === 's' || direction === 'se') {
        changes.height = Math.round(Math.max(3, Math.min(100, origHeight + dy)) * 10) / 10;
      }
      onDragEnd(el.id, changes);
    };

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  const getRenderWidth = () => {
    const w = el.width;
    if (typeof w === 'string') {
      if (w.includes('%')) return w;
      if (w.includes('px')) return `${parseFloat(w) * scale}px`;
      const n = parseFloat(w);
      return !isNaN(n) ? (n > 100 ? `${n * scale}px` : `${n}%`) : 'auto';
    }
    if (typeof w === 'number') return w > 100 ? `${w * scale}px` : `${w}%`;
    return 'auto';
  };

  const getRenderHeight = () => {
    if (!el.height) return 'auto';
    const h = el.height;
    if (typeof h === 'string') {
      if (h.includes('%')) return h;
      if (h.includes('px')) return `${parseFloat(h) * scale}px`;
      const n = parseFloat(h);
      return !isNaN(n) ? (n > 100 ? `${n * scale}px` : `${n}%`) : 'auto';
    }
    if (typeof h === 'number') return h > 100 ? `${h * scale}px` : `${h}%`;
    return 'auto';
  };

  const fontSizeScaled = (Number(el.fontSize) || 16) * scale;

  return (
    <div
      ref={ref}
      onMouseDown={onMouseDown}
      style={{
        position: 'absolute',
        left: `${el.x}%`,
        top: `${el.y}%`,
        width: getRenderWidth(),
        height: getRenderHeight(),
        cursor: 'move',
        userSelect: 'none',
        outline: selected ? '2px dashed #2563eb' : '1px dashed transparent',
        outlineOffset: '2px',
        zIndex: selected ? 15 : 3,
      }}
    >
      {el.type === 'qrcode' ? (
        <div
          style={{
            backgroundColor: 'rgba(255,255,255,0.9)',
            padding: `${Math.max(2, 4 * scale)}px`,
            borderRadius: '6px',
            border: '1px dashed #64748b',
            display: 'inline-flex',
            width: el.height ? '100%' : `${fontSizeScaled}px`,
            height: el.height ? '100%' : `${fontSizeScaled}px`,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <QRCodeSVG
            value="https://silapa.web.app/verify?cert=PREVIEW"
            size={Math.max(24, Math.round(fontSizeScaled))}
            style={{ width: '100%', height: '100%', display: 'block' }}
          />
        </div>
      ) : el.type === 'signature' ? (
        el.sigImage ? (
          <img
            src={el.sigImage}
            alt="signature"
            draggable={false}
            style={{
              width: '100%',
              height: el.height ? '100%' : 'auto',
              display: 'block',
              objectFit: 'contain',
              mixBlendMode: el.removeBg ? 'multiply' : 'normal',
            }}
          />
        ) : (
          <div
            style={{
              padding: '10px',
              height: el.height ? '100%' : 'auto',
              backgroundColor: 'rgba(241, 245, 249, 0.88)',
              border: '1px dashed #94a3b8',
              textAlign: 'center',
              fontSize: `${Math.max(9, 11 * scale)}px`,
              color: '#64748b',
              borderRadius: '8px',
            }}
          >
            <ImageIcon className="w-4 h-4 mx-auto mb-0.5 text-slate-400" />
            ลายเซ็น
          </div>
        )
      ) : el.type === 'logo' ? (
        el.logoImage ? (
          <img
            src={el.logoImage}
            alt="logo"
            draggable={false}
            style={{
              width: '100%',
              height: el.height ? '100%' : 'auto',
              display: 'block',
              objectFit: 'contain',
              mixBlendMode: el.removeBg ? 'multiply' : 'normal',
            }}
          />
        ) : (
          <div
            style={{
              padding: '10px',
              height: el.height ? '100%' : 'auto',
              backgroundColor: 'rgba(241, 245, 249, 0.88)',
              border: '1px dashed #94a3b8',
              textAlign: 'center',
              fontSize: `${Math.max(9, 11 * scale)}px`,
              color: '#64748b',
              borderRadius: '8px',
            }}
          >
            <ImageIcon className="w-4 h-4 mx-auto mb-0.5 text-slate-400" />
            โลโก้
          </div>
        )
      ) : (
        <div
          style={{
            fontSize: `${fontSizeScaled}px`,
            fontFamily: `'${el.fontFamily || 'Sarabun'}', 'Sarabun', sans-serif`,
            color: el.color || '#0f172a',
            fontWeight: el.bold ? 'bold' : 'normal',
            fontStyle: el.italic ? 'italic' : 'normal',
            textAlign: el.textAlign || 'center',
            whiteSpace: 'pre-wrap',
            lineHeight: 1.32,
          }}
        >
          {sampleData ? resolveCertPlaceholders(el.content || '', sampleData, settings) : el.content}
        </div>
      )}

      {selected && (
        <>
          <div
            onMouseDown={(e) => onResizeStart(e, 'e')}
            className="absolute top-1/2 -translate-y-1/2 -right-1.5 w-3 h-3 bg-white border-2 border-blue-600 rounded-full cursor-ew-resize z-30 shadow-xs"
          />
          <div
            onMouseDown={(e) => onResizeStart(e, 's')}
            className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-2 border-blue-600 rounded-full cursor-ns-resize z-30 shadow-xs"
          />
          <div
            onMouseDown={(e) => onResizeStart(e, 'se')}
            className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-blue-600 border-2 border-white rounded-full cursor-nwse-resize z-30 shadow-xs"
          />
        </>
      )}
    </div>
  );
};

const PropsPanel = ({ el, onChange, onDelete, onUploadMedia }) => {
  if (!el) {
    return (
      <div className="text-slate-400 text-xs text-center py-12 px-4 font-sarabun">
        คลิกเลือกข้อความ รูปภาพ หรือ QR Code บนกระดาษเกียรติบัตร เพื่อแก้ไขคุณสมบัติหรือลากย้ายตำแหน่ง
      </div>
    );
  }

  const update = (k, v) => onChange(el.id, { [k]: v });

  const handleCenterHorizontal = () => {
    let w = Number(el.width) || 50;
    if (typeof el.width === 'string' && el.width.includes('px')) {
      w = ((parseFloat(el.width) || 0) / DISPLAY_W) * 100;
    } else if (typeof el.width === 'string' && el.width.includes('%')) {
      w = parseFloat(el.width) || 50;
    } else if (w > 100) {
      w = (w / DISPLAY_W) * 100;
    }
    const newX = Math.max(0, Math.min(100, (100 - w) / 2));
    update('x', Math.round(newX * 10) / 10);
  };

  const isTextEl = el.type !== 'qrcode' && el.type !== 'logo' && el.type !== 'signature';

  return (
    <div className="p-4 space-y-3.5 text-xs font-sarabun">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <span className="font-bold font-prompt text-slate-800">
          {el.type === 'qrcode'
            ? 'ตั้งค่า QR Code'
            : el.type === 'signature'
            ? 'ตั้งค่าลายเซ็น'
            : el.type === 'logo'
            ? 'ตั้งค่าโลโก้'
            : 'แก้ไขข้อความ'}
        </span>
        <button
          type="button"
          onClick={() => onDelete(el.id)}
          className="text-rose-500 hover:text-rose-700 p-1.5 rounded-xl hover:bg-rose-50 cursor-pointer"
          title="ลบวัตถุนี้"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {isTextEl && (
        <>
          <div>
            <textarea
              value={el.content || ''}
              onChange={(e) => update('content', e.target.value)}
              rows={3}
              className="w-full border border-slate-200 rounded-xl p-2.5 text-xs focus:outline-none focus:border-blue-500 bg-slate-50"
            />
            <div className="mt-1.5 flex flex-wrap gap-1">
              {CERT_PLACEHOLDERS.slice(0, 8).map((ph) => (
                <button
                  key={ph.token}
                  type="button"
                  onClick={() => update('content', `${el.content || ''}${ph.token}`)}
                  className="px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-bold cursor-pointer"
                  title={`แทรก ${ph.label}`}
                >
                  +{ph.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold font-prompt text-slate-600 mb-1">
              รูปแบบฟอนต์ไทย
            </label>
            <select
              value={el.fontFamily || 'Sarabun'}
              onChange={(e) => update('fontFamily', e.target.value)}
              style={{ fontFamily: el.fontFamily || 'Sarabun' }}
              className="w-full border border-slate-200 rounded-xl px-2.5 py-2 text-xs bg-white cursor-pointer"
            >
              {CERT_FONTS.map((f) => (
                <option key={f} value={f} style={{ fontFamily: f }}>
                  {CERT_FONT_LABELS[f] || f}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold font-prompt text-slate-600 mb-1">
                ขนาดตัวอักษร (px)
              </label>
              <input
                type="number"
                min={8}
                max={120}
                value={el.fontSize || 16}
                onChange={(e) => update('fontSize', Number(e.target.value) || 16)}
                className="w-full border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold font-prompt text-slate-600 mb-1">
                สีตัวอักษร
              </label>
              <input
                type="color"
                value={el.color || '#0f172a'}
                onChange={(e) => update('color', e.target.value)}
                className="w-full h-[32px] border border-slate-200 rounded-xl p-0.5 bg-white cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => update('bold', !el.bold)}
              className={`flex-1 py-1.5 rounded-xl border font-bold cursor-pointer ${
                el.bold
                  ? 'bg-blue-50 border-blue-300 text-blue-700'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              B ตัวหนา
            </button>
            <button
              type="button"
              onClick={() => update('italic', !el.italic)}
              className={`flex-1 py-1.5 rounded-xl border italic font-serif cursor-pointer ${
                el.italic
                  ? 'bg-blue-50 border-blue-300 text-blue-700'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              I เอียง
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
            {['left', 'center', 'right'].map((align) => {
              const Icon =
                align === 'left' ? AlignLeft : align === 'center' ? AlignCenter : AlignRight;
              return (
                <button
                  key={align}
                  type="button"
                  onClick={() => update('textAlign', align)}
                  className={`py-1.5 rounded-lg flex items-center justify-center cursor-pointer ${
                    (el.textAlign || 'center') === align
                      ? 'bg-white text-blue-600 shadow-2xs'
                      : 'text-slate-500'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>
        </>
      )}

      {el.type === 'qrcode' && (
        <div>
          <label className="block text-[11px] font-bold font-prompt text-slate-600 mb-1">
            ขนาด QR Code (px)
          </label>
          <input
            type="number"
            min={36}
            max={160}
            value={el.fontSize || 76}
            onChange={(e) => update('fontSize', Number(e.target.value) || 76)}
            className="w-full border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs"
          />
        </div>
      )}

      {(el.type === 'signature' || el.type === 'logo') && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={onUploadMedia}
            className="w-full flex items-center justify-center gap-1.5 py-2 border border-dashed border-blue-300 rounded-xl bg-blue-50/70 hover:bg-blue-100 text-blue-700 font-bold font-prompt cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span>{el.type === 'logo' ? 'อัปโหลดรูปโลโก้' : 'อัปโหลดภาพลายเซ็น'}</span>
          </button>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(el.removeBg)}
              onChange={(e) => update('removeBg', e.target.checked)}
              className="rounded text-blue-600"
            />
            <span>โปร่งใส (ลบพื้นหลังสีขาว)</span>
          </label>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[11px] font-bold font-prompt text-slate-600 mb-1">
            ความกว้าง (%)
          </label>
          <input
            type="number"
            min={5}
            max={100}
            value={Number(el.width) || 50}
            onChange={(e) => update('width', Number(e.target.value) || 50)}
            className="w-full border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold font-prompt text-slate-600 mb-1">
            ตำแหน่ง Y (%)
          </label>
          <input
            type="number"
            min={0}
            max={95}
            value={Math.round(Number(el.y) || 0)}
            onChange={(e) => update('y', Number(e.target.value) || 0)}
            className="w-full border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={handleCenterHorizontal}
        className="w-full py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold font-prompt cursor-pointer"
      >
        จัดกึ่งกลางกระดาษ (แนวนอน)
      </button>
    </div>
  );
};

const CertCanvasEditor = ({
  elements = [],
  setElements,
  background = null,
  setBackground,
  uploadScope = 'district',
  uploadNetwork = '',
  onResetDefault,
  onCopyToAllRoles,
  sampleData = null,
  settings = {},
}) => {
  const { addToast } = useToast();
  const canvasRef = useRef(null);
  const bgFileRef = useRef(null);
  const mediaFileRef = useRef(null);

  const [scale, setScale] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [showSampleValues, setShowSampleValues] = useState(false);

  useEffect(() => {
    const update = () => {
      if (canvasRef.current && canvasRef.current.offsetWidth > 0) {
        setScale(canvasRef.current.offsetWidth / DISPLAY_W);
      }
    };
    update();
    const observer = new ResizeObserver(update);
    if (canvasRef.current) observer.observe(canvasRef.current);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [background, elements.length]);

  const updateEl = (id, changes) =>
    setElements((prev) => prev.map((e) => (e.id === id ? { ...e, ...changes } : e)));
  const deleteEl = (id) => {
    setElements((prev) => prev.filter((e) => e.id !== id));
    if (selectedId === id) setSelectedId(null);
  };
  const selectedEl = elements.find((e) => e.id === selectedId) || null;

  const addElement = (type, preset = {}) => {
    const defaults = {
      header: { content: 'หัวข้อเกียรติบัตร', fontSize: 28, fontFamily: 'Prompt', color: '#1e3a8a', bold: true },
      text: { content: 'ข้อความเพิ่มเติม', fontSize: 17, fontFamily: 'Sarabun', color: '#1e293b', bold: false },
      name: { content: '{{ชื่อ-นามสกุล}}', fontSize: 32, fontFamily: 'Prompt', color: '#0f172a', bold: true },
      date: { content: 'ให้ไว้ ณ วันที่ {{วันที่ออก}}', fontSize: 15, fontFamily: 'Sarabun', color: '#475569', bold: false },
      certno: { content: 'เลขที่ {{เลขที่}}', fontSize: 13, fontFamily: 'Sarabun', color: '#334155', bold: true, textAlign: 'left', x: 5, y: 5, width: 30 },
      signature: { content: '', width: 18, height: 11, removeBg: true, x: 58, y: 70 },
      logo: { content: '', width: 11, height: 15, removeBg: true, x: 44, y: 4 },
      qrcode: { content: '', fontSize: 76, fontFamily: 'Sarabun', color: '#0f172a', width: 11, height: 16, x: 6, y: 74 },
    };
    const base = defaults[type] || defaults.text;
    const newEl = {
      id: genId(),
      type,
      italic: false,
      textAlign: 'center',
      width: 60,
      x: 20,
      y: 44,
      ...base,
      ...preset,
    };
    setElements((prev) => [...prev, newEl]);
    setSelectedId(newEl.id);
  };

  const handleBgUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const { url } = await uploadCertificateAsset(
        file,
        { maxWidth: 1400, maxHeight: 990, quality: 0.88, preservePng: false },
        { scope: uploadScope, network: uploadNetwork, assetType: 'canvas_bg' }
      );
      setBackground(url);
      addToast('อัปโหลดพื้นหลังเกียรติบัตรเรียบร้อยแล้ว', 'success');
    } catch (err) {
      addToast(err?.message || 'ไม่สามารถอัปโหลดพื้นหลังได้', 'error');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleMediaUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selectedId) return;
    const targetType = selectedEl?.type === 'logo' ? 'logo' : 'signature';
    setIsUploading(true);
    try {
      const { url } = await uploadCertificateAsset(
        file,
        { maxWidth: 500, maxHeight: 350, quality: 0.9, preservePng: true },
        { scope: uploadScope, network: uploadNetwork, assetType: targetType }
      );
      if (targetType === 'logo') {
        updateEl(selectedId, { logoImage: url });
      } else {
        updateEl(selectedId, { sigImage: url });
      }
      addToast('อัปโหลดรูปภาพเรียบร้อยแล้ว', 'success');
    } catch (err) {
      addToast(err?.message || 'ไม่สามารถอัปโหลดรูปภาพได้', 'error');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const TOOLS = [
    { label: '+ หัวข้อ', type: 'header', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
    { label: '+ ข้อความ', type: 'text', cls: 'bg-slate-50 text-slate-700 border-slate-200' },
    { label: '+ ชื่อผู้รับ', type: 'name', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    { label: '+ โรงเรียน', type: 'text', preset: { content: '{{โรงเรียน}}', fontSize: 18, bold: true, color: '#1d4ed8', y: 40 }, cls: 'bg-sky-50 text-sky-700 border-sky-200' },
    { label: '+ รายการแข่ง', type: 'text', preset: { content: 'รายการ {{รายการแข่งขัน}}', fontSize: 17, y: 50 }, cls: 'bg-teal-50 text-teal-700 border-teal-200' },
    { label: '+ รางวัล', type: 'text', preset: { content: 'ได้รับรางวัลระดับ {{รางวัล}}', fontSize: 18, bold: true, color: '#b45309', y: 57 }, cls: 'bg-amber-50 text-amber-800 border-amber-200' },
    { label: '+ ตำแหน่ง', type: 'text', preset: { content: 'ปฏิบัติหน้าที่ {{ตำแหน่ง}}', fontSize: 17, bold: true, y: 50 }, cls: 'bg-purple-50 text-purple-700 border-purple-200' },
    { label: '+ วันที่', type: 'date', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { label: '+ เลขที่', type: 'certno', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
    { label: '+ ลายเซ็น', type: 'signature', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
    { label: '+ โลโก้', type: 'logo', cls: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200' },
    { label: '+ QR Code', type: 'qrcode', cls: 'bg-orange-50 text-orange-700 border-orange-200' },
  ];

  return (
    <div className="flex flex-col xl:flex-row gap-4 items-stretch">
      {/* Left Element Toolbar */}
      <div className="w-full xl:w-44 shrink-0 bg-white rounded-2xl border border-slate-200 p-3 space-y-2 shadow-2xs">
        <div className="text-[10.5px] font-bold font-prompt text-slate-500 uppercase tracking-wider">
          เพิ่มองค์ประกอบ
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-1 gap-1.5">
          {TOOLS.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => addElement(t.type, t.preset)}
              className={`text-[11px] py-1.5 px-2.5 rounded-xl border font-bold font-prompt text-left cursor-pointer transition-transform hover:scale-[1.01] whitespace-nowrap truncate ${t.cls}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <hr className="border-slate-100 my-2" />

        <input ref={bgFileRef} type="file" accept="image/*" className="hidden" onChange={handleBgUpload} />
        <input ref={mediaFileRef} type="file" accept="image/*" className="hidden" onChange={handleMediaUpload} />

        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => bgFileRef.current?.click()}
            className="w-full py-2 px-2.5 rounded-xl border border-dashed border-blue-300 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-[11px] font-bold font-prompt cursor-pointer flex items-center justify-center gap-1"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span>อัปโหลดพื้นหลัง</span>
          </button>

          {background && (
            <button
              type="button"
              onClick={() => setBackground(null)}
              className="w-full py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-bold font-prompt cursor-pointer"
            >
              ✕ ลบพื้นหลัง
            </button>
          )}

          {onCopyToAllRoles && (
            <button
              type="button"
              onClick={onCopyToAllRoles}
              className="w-full py-1.5 px-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold font-prompt cursor-pointer flex items-center justify-center gap-1"
              title="คัดลอกพื้นหลังและตำแหน่งไปอีก 3 ประเภท"
            >
              <Copy className="w-3 h-3 shrink-0" />
              <span>คัดลอกไป 4 ประเภท</span>
            </button>
          )}

          {onResetDefault && (
            <button
              type="button"
              onClick={onResetDefault}
              className="w-full py-1.5 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold font-prompt cursor-pointer flex items-center justify-center gap-1"
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span>รีเซ็ตค่าเริ่มต้น</span>
            </button>
          )}
        </div>
      </div>

      {/* Center Interactive Canvas */}
      <div className="flex-1 bg-slate-100 rounded-2xl border border-slate-200 p-3 sm:p-5 flex flex-col items-center justify-center min-w-0">
        <div className="w-full max-w-[794px] flex items-center justify-between gap-2 mb-2.5 text-xs font-sarabun">
          <span className="text-slate-500">
            คลิกเลือกเพื่อแก้ไข • ลากเพื่อย้าย • ดึงจุดสีน้ำเงินเพื่อย่อ-ขยาย
          </span>
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-slate-200 font-bold text-slate-700 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={showSampleValues}
              onChange={(e) => setShowSampleValues(e.target.checked)}
              className="rounded text-blue-600"
            />
            <span>จำลองข้อความจริง</span>
          </label>
        </div>

        <div
          ref={canvasRef}
          onClick={(e) => {
            if (e.target === canvasRef.current) setSelectedId(null);
          }}
          className="relative shadow-2xl rounded-sm overflow-hidden select-none w-full"
          style={{
            maxWidth: `${DISPLAY_W}px`,
            aspectRatio: `${DISPLAY_W}/${DISPLAY_H}`,
            background: background
              ? `url(${background}) center/cover no-repeat`
              : 'linear-gradient(135deg, #fffdf7 0%, #ffffff 48%, #f0f6ff 100%)',
          }}
        >
          {!background && (
            <div className="pointer-events-none absolute inset-[12px] border-[3px] border-blue-900 rounded-lg opacity-85" />
          )}

          {elements.map((el) => (
            <CertCanvasElement
              key={el.id}
              el={el}
              selected={selectedId === el.id}
              scale={scale}
              onSelect={setSelectedId}
              onDragEnd={updateEl}
              sampleData={showSampleValues ? sampleData : null}
              settings={settings}
            />
          ))}
        </div>
      </div>

      {/* Right Properties Panel */}
      <div className="w-full xl:w-68 shrink-0 bg-white rounded-2xl border border-slate-200 shadow-2xs relative overflow-y-auto max-h-[620px]">
        {isUploading && (
          <div className="absolute inset-0 bg-white/85 z-20 flex flex-col items-center justify-center backdrop-blur-xs">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-1.5" />
            <span className="text-xs font-bold text-slate-600">กำลังประมวลผลรูป...</span>
          </div>
        )}
        <PropsPanel
          el={selectedEl}
          onChange={updateEl}
          onDelete={deleteEl}
          onUploadMedia={() => mediaFileRef.current?.click()}
        />
      </div>
    </div>
  );
};

export default CertCanvasEditor;
