import React, { useState, useEffect, useRef, useCallback } from 'react';
import './ImageCropModal.css';

/**
 * Aspect ratio presets with customer-facing descriptions
 */
const ASPECT_PRESETS = [
  { id: '16/9', label: '16:9 Widescreen', value: 16 / 9, desc: 'Hero slideshow & Company in Action' },
  { id: '4/3', label: '4:3 Editorial', value: 4 / 3, desc: 'Office photo & facility cards' },
  { id: '1/1', label: '1:1 Square', value: 1 / 1, desc: 'Product card image & square avatars' },
  { id: '3/4', label: '3:4 Portrait', value: 3 / 4, desc: 'Leadership & Clinical Support cards' },
  { id: 'free', label: 'Free Crop', value: null, desc: 'Custom unconstrained framing' }
];

/**
 * Maps target context to the customer-facing default preset
 */
function getDefaultAspectForContext(context) {
  switch (context) {
    case 'hero':
      return '16/9';
    case 'about':
      return '16/9';
    case 'team':
      return '3/4';
    case 'product':
      return '1/1';
    case 'brand-logo':
    case 'category-logo':
      return '16/9';
    case 'office':
      return '4/3';
    default:
      return '16/9';
  }
}

export default function ImageCropModal({
  isOpen,
  imageSrc,
  fileName = 'image.png',
  mimeType = 'image/png',
  targetContext = 'general',
  title = 'Crop & Frame Image',
  onApply,
  onCancel
}) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState('');
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });

  // Framing & transform state
  const defaultPresetId = getDefaultAspectForContext(targetContext);
  const [aspectPreset, setAspectPreset] = useState(defaultPresetId);
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isProcessing, setIsProcessing] = useState(false);

  // References
  const imageRef = useRef(null);
  const cropBoxRef = useRef(null);
  const previewCanvasRef = useRef(null);
  const containerRef = useRef(null);

  // Calculate current numerical aspect ratio
  const currentAspect = ASPECT_PRESETS.find((p) => p.id === aspectPreset)?.value ?? null;

  // Reset transforms whenever a new image opens
  useEffect(() => {
    if (isOpen && imageSrc) {
      setImageLoaded(false);
      setImageError('');
      setScale(1);
      setRotation(0);
      setOffset({ x: 0, y: 0 });
      setAspectPreset(getDefaultAspectForContext(targetContext));

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
        setImageLoaded(true);
      };
      img.onerror = () => {
        setImageError('Unable to load image for cropping. You may upload directly without cropping.');
      };
      img.src = typeof imageSrc === 'string' ? imageSrc : URL.createObjectURL(imageSrc);
    }
  }, [isOpen, imageSrc, targetContext]);

  // Handle Drag to Pan (Mouse & Touch)
  const handleMouseDown = (e) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({
      x: e.clientX - offset.x,
      y: e.clientY - offset.y
    });
  };

  const handleMouseMove = useCallback((e) => {
    if (!isDragging) return;
    setOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  }, [isDragging, dragStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleTouchStart = (e) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      setIsDragging(true);
      setDragStart({
        x: touch.clientX - offset.x,
        y: touch.clientY - offset.y
      });
    }
  };

  const handleTouchMove = useCallback((e) => {
    if (!isDragging || e.touches.length !== 1) return;
    const touch = e.touches[0];
    setOffset({
      x: touch.clientX - dragStart.x,
      y: touch.clientY - dragStart.y
    });
  }, [isDragging, dragStart]);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('touchend', handleMouseUp);
    } else {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp, handleTouchMove]);

  // Zoom via wheel inside crop workspace
  const handleWheel = (e) => {
    e.preventDefault();
    const delta = e.deltaY * -0.0015;
    setScale((prev) => Math.min(3.5, Math.max(0.6, Number((prev + delta).toFixed(3)))));
  };

  const handleRotate90 = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const handleReset = () => {
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  // Render Live Customer-Side Preview to <canvas>
  const updatePreviewCanvas = useCallback(() => {
    const canvas = previewCanvasRef.current;
    const img = imageRef.current;
    const cropBox = cropBoxRef.current;
    if (!canvas || !img || !cropBox || !imageLoaded) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Use cropBox client dimensions
    const boxRect = cropBox.getBoundingClientRect();
    const boxW = boxRect.width;
    const boxH = boxRect.height;

    // Set preview canvas resolution matching aspect ratio
    canvas.width = 400;
    canvas.height = Math.round(400 * (boxH / boxW));

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Save state
    ctx.save();
    // Center origin
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);

    // Compute relative scaling between workspace cropBox and preview canvas
    const previewScaleFactor = canvas.width / boxW;
    const drawW = img.offsetWidth * scale * previewScaleFactor;
    const drawH = img.offsetHeight * scale * previewScaleFactor;
    const drawX = (offset.x * previewScaleFactor) - (drawW / 2);
    const drawY = (offset.y * previewScaleFactor) - (drawH / 2);

    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();
  }, [imageLoaded, offset, scale, rotation, currentAspect]);

  useEffect(() => {
    updatePreviewCanvas();
  }, [updatePreviewCanvas]);

  // Generate crisp high-resolution cropped File on Apply
  const handleApplyCrop = async () => {
    const img = imageRef.current;
    const cropBox = cropBoxRef.current;
    if (!img || !cropBox || !imageLoaded) {
      onCancel();
      return;
    }

    setIsProcessing(true);
    try {
      const boxRect = cropBox.getBoundingClientRect();
      const imgRect = img.getBoundingClientRect();

      // Output resolution target: crisp high-definition
      const targetWidth = Math.min(2048, Math.max(800, Math.round(boxRect.width * 2.5)));
      const targetHeight = Math.round(targetWidth * (boxRect.height / boxRect.width));

      const outCanvas = document.createElement('canvas');
      outCanvas.width = targetWidth;
      outCanvas.height = targetHeight;
      const ctx = outCanvas.getContext('2d');

      if (!ctx) throw new Error('Could not get canvas context.');

      // Crisp rendering
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Transform origin to canvas center
      ctx.translate(outCanvas.width / 2, outCanvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);

      // Scale factor from screen cropBox to high-res canvas
      const scaleToCanvas = targetWidth / boxRect.width;
      const drawWidth = img.offsetWidth * scale * scaleToCanvas;
      const drawHeight = img.offsetHeight * scale * scaleToCanvas;
      const drawX = (offset.x * scaleToCanvas) - (drawWidth / 2);
      const drawY = (offset.y * scaleToCanvas) - (drawHeight / 2);

      ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);

      // Determine output format (PNG for logos to preserve transparency, else JPEG/WEBP)
      const isLogo = targetContext.includes('logo') || mimeType === 'image/png' || fileName.toLowerCase().endsWith('.png') || fileName.toLowerCase().endsWith('.svg');
      const outMime = isLogo ? 'image/png' : 'image/jpeg';
      const outQuality = isLogo ? undefined : 0.92;

      outCanvas.toBlob(
        (blob) => {
          if (!blob) {
            setIsProcessing(false);
            setImageError('Failed to generate cropped image blob.');
            return;
          }
          const safeName = fileName.replace(/\.[^.]+$/, '') + (isLogo ? '.png' : '.jpg');
          const croppedFile = new File([blob], safeName, { type: outMime });
          const previewUrl = URL.createObjectURL(blob);

          setIsProcessing(false);
          onApply(croppedFile, previewUrl);
        },
        outMime,
        outQuality
      );
    } catch (err) {
      console.error('Error generating cropped image:', err);
      setIsProcessing(false);
      setImageError('Crop processing failed. Please try again.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="admin-modal-backdrop image-crop-backdrop" role="dialog" aria-modal="true">
      <div className="admin-modal-dialog image-crop-dialog">
        {/* Header */}
        <div className="image-crop-header">
          <div>
            <h3>{title}</h3>
            <p className="image-crop-subtitle">
              Frame and position the exact visible region that will appear on the customer-facing website.
            </p>
          </div>
          <button
            type="button"
            className="image-crop-close-btn"
            onClick={onCancel}
            aria-label="Close Crop Modal"
          >
            &times;
          </button>
        </div>

        {imageError && (
          <div className="image-crop-error-banner">
            <span>⚠ {imageError}</span>
            <button
              type="button"
              className="adm-btn adm-btn-secondary adm-btn-sm"
              onClick={() => onApply(imageSrc, typeof imageSrc === 'string' ? imageSrc : '')}
            >
              Use Uncropped File
            </button>
          </div>
        )}

        {/* Main Workspace (Crop Area + Customer Live Preview) */}
        <div className="image-crop-body">
          {/* LEFT: Interactive Cropping Canvas Workspace */}
          <div className="image-crop-workspace-col">
            <div className="image-crop-aspect-bar">
              <span className="image-crop-bar-label">Aspect Ratio:</span>
              <div className="image-crop-preset-pills">
                {ASPECT_PRESETS.map((p) => {
                  const isActive = aspectPreset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`image-crop-preset-pill ${isActive ? 'is-active' : ''}`}
                      onClick={() => setAspectPreset(p.id)}
                      title={p.desc}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              ref={containerRef}
              className="image-crop-stage"
              onWheel={handleWheel}
              onMouseDown={handleMouseDown}
              onTouchStart={handleTouchStart}
            >
              {/* The Crop Framing Mask Box */}
              <div
                ref={cropBoxRef}
                className="image-crop-bounding-box"
                style={{
                  aspectRatio: currentAspect ? `${currentAspect}` : 'auto',
                  width: currentAspect && currentAspect < 1 ? '56%' : '84%',
                  height: currentAspect && currentAspect < 1 ? '84%' : 'auto'
                }}
              >
                <div className="image-crop-grid-rule" />
                <span className="image-crop-corner top-left" />
                <span className="image-crop-corner top-right" />
                <span className="image-crop-corner bottom-left" />
                <span className="image-crop-corner bottom-right" />
              </div>

              {/* The underlying draggable & zoomable image */}
              {imageSrc && (
                <img
                  ref={imageRef}
                  src={typeof imageSrc === 'string' ? imageSrc : URL.createObjectURL(imageSrc)}
                  alt="Crop preview target"
                  className="image-crop-target-img"
                  style={{
                    transform: `translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${scale})`,
                    cursor: isDragging ? 'grabbing' : 'grab'
                  }}
                  draggable={false}
                />
              )}

              <div className="image-crop-drag-hint">
                <span>✋ Drag image to reposition · Scroll or use slider to zoom</span>
              </div>
            </div>

            {/* Slider & Quick Controls */}
            <div className="image-crop-controls-bar">
              <div className="image-crop-zoom-group">
                <span className="image-crop-ctrl-label">Zoom:</span>
                <button
                  type="button"
                  className="image-crop-mini-btn"
                  onClick={() => setScale((s) => Math.max(0.6, Number((s - 0.1).toFixed(2))))}
                  title="Zoom Out"
                >
                  −
                </button>
                <input
                  type="range"
                  min="0.6"
                  max="3.5"
                  step="0.05"
                  value={scale}
                  onChange={(e) => setScale(parseFloat(e.target.value))}
                  className="image-crop-zoom-slider"
                  aria-label="Image Zoom Slider"
                />
                <button
                  type="button"
                  className="image-crop-mini-btn"
                  onClick={() => setScale((s) => Math.min(3.5, Number((s + 0.1).toFixed(2))))}
                  title="Zoom In"
                >
                  +
                </button>
                <span className="image-crop-zoom-val">{Math.round(scale * 100)}%</span>
              </div>

              <div className="image-crop-btn-group">
                <button
                  type="button"
                  className="adm-btn adm-btn-secondary adm-btn-sm"
                  onClick={handleRotate90}
                  title="Rotate image 90 degrees clockwise"
                >
                  ↻ Rotate 90°
                </button>
                <button
                  type="button"
                  className="adm-btn adm-btn-secondary adm-btn-sm"
                  onClick={handleReset}
                  title="Reset position and zoom"
                >
                  ↺ Reset
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Live Real-Time Customer-Side Preview Mockup */}
          <div className="image-crop-preview-col">
            <div className="image-crop-preview-header">
              <span className="image-crop-badge-pill">LIVE CUSTOMER PREVIEW</span>
              <h4>Storefront Appearance</h4>
              <p>Simulates how this cropped image renders directly inside the public customer interface.</p>
            </div>

            {/* Customer-Facing Contextual Container Mockup */}
            <div className={`image-crop-mockup-frame mockup-context-${targetContext}`}>
              {targetContext === 'product' && (
                <div className="mockup-product-card">
                  <div className="mockup-product-img-box">
                    <canvas ref={previewCanvasRef} className="mockup-preview-canvas" />
                  </div>
                  <div className="mockup-product-info">
                    <span className="mockup-product-tag">Medical Device</span>
                    <span className="mockup-product-title">Sample Product Title</span>
                    <span className="mockup-product-link">View Details →</span>
                  </div>
                </div>
              )}

              {(targetContext === 'brand-logo' || targetContext === 'category-logo') && (
                <div className="mockup-brand-card">
                  <div className="mockup-brand-logo-wrap">
                    <canvas ref={previewCanvasRef} className="mockup-preview-canvas" />
                  </div>
                  <div className="mockup-brand-footer">
                    <span>Clinical Manufacturer Portfolio</span>
                    <span className="mockup-brand-cta">Browse Categories →</span>
                  </div>
                </div>
              )}

              {targetContext === 'team' && (
                <div className="mockup-team-card">
                  <div className="mockup-team-portrait">
                    <canvas ref={previewCanvasRef} className="mockup-preview-canvas" />
                  </div>
                  <div className="mockup-team-info">
                    <span className="mockup-team-name">Executive Member</span>
                    <span className="mockup-team-role">Clinical Support &amp; Distribution</span>
                  </div>
                </div>
              )}

              {targetContext === 'hero' && (
                <div className="mockup-hero-viewport">
                  <div className="mockup-hero-canvas-wrap">
                    <canvas ref={previewCanvasRef} className="mockup-preview-canvas" />
                    <div className="mockup-hero-overlay-gradient" />
                  </div>
                  <div className="mockup-hero-emblem-badge">
                    <span className="mockup-hero-logo-letter">S</span>
                    <span className="mockup-hero-title">SRIYAS HEALTHCARE</span>
                  </div>
                </div>
              )}

              {targetContext === 'office' && (
                <div className="mockup-office-card">
                  <div className="mockup-office-frame">
                    <canvas ref={previewCanvasRef} className="mockup-preview-canvas" />
                    <span className="mockup-office-badge">🔍 Click to enlarge</span>
                  </div>
                  <div className="mockup-office-caption">
                    Corporate Office &amp; Distribution Centre, Chennai
                  </div>
                </div>
              )}

              {(!['product', 'brand-logo', 'category-logo', 'team', 'hero', 'office'].includes(targetContext)) && (
                <div className="mockup-general-card">
                  <canvas ref={previewCanvasRef} className="mockup-preview-canvas" />
                  <div className="mockup-general-caption">
                    Customer Layout Preview ({naturalSize.width} × {naturalSize.height}px source)
                  </div>
                </div>
              )}
            </div>

            <div className="image-crop-dimensions-note">
              <span>Source: {naturalSize.width} × {naturalSize.height} px</span>
              <span>• Aspect: {aspectPreset.toUpperCase()}</span>
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="admin-modal-actions image-crop-actions">
          <button
            type="button"
            className="adm-btn adm-btn-secondary"
            onClick={onCancel}
            disabled={isProcessing}
          >
            Cancel
          </button>
          <button
            type="button"
            className="adm-btn adm-btn-primary image-crop-apply-btn"
            onClick={handleApplyCrop}
            disabled={!imageLoaded || isProcessing}
          >
            {isProcessing ? 'Processing High-Res Crop...' : '✓ Apply Crop & Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
