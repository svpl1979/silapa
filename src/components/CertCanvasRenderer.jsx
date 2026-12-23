import React, { useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  DISPLAY_W,
  DISPLAY_H,
  resolveCertPlaceholders,
  ensureCertificateFontsLoaded,
} from '../utils/certCanvasUtils';

const parsePxOrPctWidth = (w) => {
  if (typeof w === 'number') return w > 100 ? `${w}px` : `${w}%`;
  if (typeof w === 'string' && w.trim()) return w;
  return 'auto';
};

const parsePxOrPctHeight = (h) => {
  if (!h) return 'auto';
  if (typeof h === 'number') return h > 100 ? `${h}px` : `${h}%`;
  if (typeof h === 'string' && h.trim()) return h;
  return 'auto';
};

/**
 * Print an A4 landscape certificate cleanly via hidden iframe (avoids page layout clipping).
 */
export const printCertificateViaIframe = (elementId = 'cert-print-area', docTitle = 'เกียรติบัตร') => {
  const el = document.getElementById(elementId);
  if (!el) return false;

  const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>${docTitle}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@400;600;700&family=Charm:wght@400;700&family=Kanit:wght@400;600;700&family=Mali:wght@400;600;700&family=Mitr:wght@400;600;700&family=Niramit:wght@400;600;700&family=Prompt:wght@400;600;700;800&family=Sarabun:wght@400;600;700&family=Sriracha&family=Trirong:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    @page { size: A4 landscape; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body {
      margin: 0;
      padding: 0;
      width: 297mm;
      height: 210mm;
      background: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    #${elementId} {
      width: 297mm !important;
      height: 210mm !important;
      transform: none !important;
      box-shadow: none !important;
    }
  </style>
</head>
<body>
  ${el.outerHTML}
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentWindow?.document || iframe.contentDocument;
  iframeDoc.open();
  iframeDoc.write(html);
  iframeDoc.close();

  iframe.onload = () => {
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1500);
      }
    }, 350);
  };
  return true;
};

/**
 * Pure explicit-hex A4 Landscape (794x561) certificate canvas renderer.
 * Safe for html2canvas-pro / html2pdf.js export and responsive scaled preview.
 */
const CertCanvasRenderer = ({
  elements = [],
  background = null,
  certData = {},
  settings = {},
  elementId = 'cert-print-area',
  scale = 1,
}) => {
  useEffect(() => {
    ensureCertificateFontsLoaded();
  }, []);

  const certCode = certData.certNumber || certData.id || 'PREVIEW';
  const verifyUrl = `${
    typeof window !== 'undefined' ? window.location.origin : 'https://silapa.web.app'
  }/verify?cert=${encodeURIComponent(certCode)}`;

  return (
    <div
      id={elementId}
      style={{
        width: `${DISPLAY_W}px`,
        height: `${DISPLAY_H}px`,
        position: 'relative',
        backgroundColor: '#ffffff',
        overflow: 'hidden',
        color: '#0f172a',
        fontFamily: "'Sarabun', sans-serif",
        boxShadow: '0 14px 36px rgba(15, 23, 42, 0.14)',
        transform: scale !== 1 ? `scale(${scale})` : undefined,
        transformOrigin: 'top left',
        flexShrink: 0,
      }}
    >
      {/* Background Image or Default Official Frame */}
      {background ? (
        <img
          src={background}
          alt="Certificate Background"
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'fill',
            zIndex: 0,
            pointerEvents: 'none',
          }}
        />
      ) : (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(135deg, #fffdf7 0%, #ffffff 48%, #f0f6ff 100%)',
            zIndex: 0,
            pointerEvents: 'none',
          }}
        >
          {/* Classic double-border fallback when user has not uploaded a custom background */}
          <div
            style={{
              position: 'absolute',
              inset: '14px',
              border: '4px solid #1e3a8a',
              borderRadius: '10px',
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: '21px',
              border: '1.5px solid #d97706',
              borderRadius: '7px',
              opacity: 0.75,
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '25px',
              left: '25px',
              width: '32px',
              height: '32px',
              borderTop: '3px solid #d97706',
              borderLeft: '3px solid #d97706',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '25px',
              right: '25px',
              width: '32px',
              height: '32px',
              borderTop: '3px solid #d97706',
              borderRight: '3px solid #d97706',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: '25px',
              left: '25px',
              width: '32px',
              height: '32px',
              borderBottom: '3px solid #d97706',
              borderLeft: '3px solid #d97706',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: '25px',
              right: '25px',
              width: '32px',
              height: '32px',
              borderBottom: '3px solid #d97706',
              borderRight: '3px solid #d97706',
            }}
          />
        </div>
      )}

      {/* Canvas Elements */}
      {(elements || []).map((el) => {
        if (el.type === 'qrcode') {
          const qrSize = Number(el.fontSize) || 76;
          return (
            <div
              key={el.id}
              style={{
                position: 'absolute',
                left: `${el.x}%`,
                top: `${el.y}%`,
                width: el.height ? 'auto' : `${qrSize}px`,
                height: el.height ? `${el.height}%` : `${qrSize}px`,
                zIndex: 2,
                backgroundColor: 'rgba(255,255,255,0.92)',
                padding: '4px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <QRCodeSVG
                value={verifyUrl}
                size={qrSize}
                level="M"
                style={{
                  width: el.height ? 'auto' : '100%',
                  height: el.height ? '100%' : '100%',
                  display: 'block',
                }}
              />
            </div>
          );
        }

        if (el.type === 'signature' || el.type === 'logo') {
          const imgUrl = el.type === 'logo' ? el.logoImage : el.sigImage;
          if (!imgUrl) return null;
          return (
            <div
              key={el.id}
              style={{
                position: 'absolute',
                left: `${el.x}%`,
                top: `${el.y}%`,
                width: parsePxOrPctWidth(el.width),
                height: parsePxOrPctHeight(el.height),
                zIndex: 2,
              }}
            >
              <img
                src={imgUrl}
                alt={el.type}
                crossOrigin="anonymous"
                referrerPolicy="no-referrer"
                style={{
                  width: '100%',
                  height: el.height ? '100%' : 'auto',
                  display: 'block',
                  objectFit: 'contain',
                  mixBlendMode: el.removeBg ? 'multiply' : 'normal',
                }}
              />
            </div>
          );
        }

        return (
          <div
            key={el.id}
            style={{
              position: 'absolute',
              left: `${el.x}%`,
              top: `${el.y}%`,
              width: parsePxOrPctWidth(el.width),
              height: parsePxOrPctHeight(el.height),
              fontSize: `${Number(el.fontSize) || 16}px`,
              fontFamily: `'${el.fontFamily || 'Sarabun'}', 'Sarabun', sans-serif`,
              color: el.color || '#0f172a',
              fontWeight: el.bold ? 'bold' : 'normal',
              fontStyle: el.italic ? 'italic' : 'normal',
              textAlign: el.textAlign || 'center',
              whiteSpace: 'pre-wrap',
              lineHeight: 1.32,
              zIndex: 2,
            }}
          >
            {resolveCertPlaceholders(el.content || '', certData, settings)}
          </div>
        );
      })}
    </div>
  );
};

export default CertCanvasRenderer;
