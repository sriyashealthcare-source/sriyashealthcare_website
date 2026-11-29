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
  const [resolvedSrc, setResolvedSrc] = useState('');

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

  // Reset transforms and resolve image source cleanly whenever a new image opens
  useEffect(() => {
    if (!isOpen || !imageSrc) {
      setResolvedSrc('');
      setImageLoaded(false);
      setImageError('');
      return;
    }

    setImageLoaded(false);
    setImageError('');
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setAspectPreset(getDefaultAspectForContext(targetContext));

    let isSubscribed = true;

    // 1. If imageSrc is a local File or Blob, read via FileReader as Data URL (Data URLs never taint the canvas)
    if (imageSrc instanceof Blob || imageSrc instanceof File) {
      const reader = new FileReader();
      reader.onload = (e) => {
        if (!isSubscribed) return;
        const dataUrl = e.target?.result;
        if (!dataUrl) {
          setImageError('Failed to read image file data.');
          return;
        }
        setResolvedSrc(dataUrl);

        const img = new Image();
        img.onload = () => {
          if (!isSubscribed) return;
          setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
          setImageLoaded(true);
        };
        img.onerror = (err) => {
          if (!isSubscribed) return;
          console.error('Image element error loading data URL:', err);
          setImageError('Unable to decode image file for cropping. You may upload directly without cropping.');
        };
        img.src = dataUrl;
      };
      reader.onerror = (err) => {
        if (!isSubscribed) return;
        console.error('FileReader error reading image file:', err);
        setImageError('Unable to read selected image file.');
      };
      reader.readAsDataURL(imageSrc);
    } else if (typeof imageSrc === 'string') {
      // 2. If imageSrc is a string URL (e.g. existing image for re-cropping)
      let finalUrl = imageSrc;
      // Append cache-busting query parameter for http/https and local /images/... URLs to ensure browser requests fresh CORS response
      if (
        !finalUrl.startsWith('data:') &&
        !finalUrl.startsWith('blob:') &&
        !finalUrl.includes('?t=') &&
        !finalUrl.includes('&t=')
      ) {
        const separator = finalUrl.includes('?') ? '&' : '?';
        finalUrl = `${finalUrl}${separator}t=${Date.now()}`;
      }

      setResolvedSrc(finalUrl);

      const img = new Image();
      // Set crossOrigin BEFORE src so the request includes CORS headers
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (!isSubscribed) return;
        setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
        setImageLoaded(true);
      };
      img.onerror = (err) => {
        if (!isSubscribed) return;
        console.error('Failed to load image from URL for cropping:', finalUrl, err);
        setImageError('Unable to load image for cropping. You may upload directly without cropping.');
      };
      img.src = finalUrl;
    } else {
      setImageError('Unsupported image source type.');
    }

    return () => {
      isSubscribed = false;
    };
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
    if (!img.complete || !img.naturalWidth || img.naturalWidth <= 0 || img.naturalHeight <= 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Use cropBox client dimensions
    const boxRect = cropBox.getBoundingClientRect();
    const boxW = Math.max(1, Math.round(boxRect.width));
    const boxH = Math.max(1, Math.round(boxRect.height));

    // Set preview canvas resolution matching aspect ratio
    canvas.width = 400;
    canvas.height = Math.max(1, Math.round(400 * (boxH / boxW)));

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Save state
    ctx.save();
    // Center origin
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);

    // Compute relative scaling between workspace cropBox and preview canvas
    const previewScaleFactor = canvas.width / boxW;
    const baseW = img.offsetWidth || img.naturalWidth;
    const baseH = img.offsetHeight || img.naturalHeight;
    const drawW = Math.max(1, baseW * scale * previewScaleFactor);
    const drawH = Math.max(1, baseH * scale * previewScaleFactor);
    const drawX = (offset.x * previewScaleFactor) - (drawW / 2);
    const drawY = (offset.y * previewScaleFactor) - (drawH / 2);

    try {
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
    } catch (e) {
      console.warn('Canvas preview draw warning:', e);
    }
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

    // Verify image has loaded with valid natural dimensions
    if (!img.complete || !img.naturalWidth || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
      console.error("Crop export error: Image is not complete or has zero natural dimensions.", {
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight
      });
      setImageError("Image is still loading. Please wait a moment and click Apply again.");
      return;
    }

    setIsProcessing(true);
    setImageError('');

    try {
      const boxRect = cropBox.getBoundingClientRect();
      const boxW = Math.max(1, Math.round(boxRect.width));
      const boxH = Math.max(1, Math.round(boxRect.height));

      // Output resolution target: crisp high-definition capped at 1920px max dimension
      const maxDimension = 1920;
      let targetWidth = Math.max(400, Math.round(boxW * 2));
      let targetHeight = Math.max(1, Math.round(targetWidth * (boxH / boxW)));

      if (targetWidth > maxDimension || targetHeight > maxDimension) {
        if (targetWidth >= targetHeight) {
          targetHeight = Math.max(1, Math.round((targetHeight / targetWidth) * maxDimension));
          targetWidth = maxDimension;
        } else {
          targetWidth = Math.max(1, Math.round((targetWidth / targetHeight) * maxDimension));
          targetHeight = maxDimension;
        }
      }

      const outCanvas = document.createElement('canvas');
      outCanvas.width = targetWidth;
      outCanvas.height = targetHeight;
      const ctx = outCanvas.getContext('2d');

      if (!ctx) throw new Error('Could not get 2D canvas context.');

      // Crisp rendering
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Determine output format (PNG for logos to preserve transparency, else JPEG at 0.90 quality)
      const isPng = (
        targetContext.includes('logo') ||
        mimeType === 'image/png' ||
        (typeof fileName === 'string' && fileName.toLowerCase().endsWith('.png')) ||
        (typeof fileName === 'string' && fileName.toLowerCase().endsWith('.svg'))
      );

      // If exporting to JPEG, prefill white background to prevent black alpha matte
      if (!isPng) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
      }

      // Transform origin to canvas center
      ctx.translate(outCanvas.width / 2, outCanvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);

      // Scale factor from screen cropBox to high-res canvas
      const scaleToCanvas = targetWidth / boxW;
      const baseW = img.offsetWidth || img.naturalWidth;
      const baseH = img.offsetHeight || img.naturalHeight;
      const drawWidth = Math.max(1, baseW * scale * scaleToCanvas);
      const drawHeight = Math.max(1, baseH * scale * scaleToCanvas);
      const drawX = (offset.x * scaleToCanvas) - (drawWidth / 2);
      const drawY = (offset.y * scaleToCanvas) - (drawHeight / 2);

      ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);

      const outMime = isPng ? 'image/png' : 'image/jpeg';
      const outQuality = isPng ? undefined : 0.9;

      outCanvas.toBlob(
        (blob) => {
          if (!blob) {
            setIsProcessing(false);
            console.error("Crop export error: Canvas toBlob returned null or empty blob.");
            setImageError('Failed to generate cropped image data. Canvas export returned empty.');
            return;
          }

          const baseName = (fileName || 'photo').replace(/\.[^.]+$/, '');
          const extension = isPng ? '.png' : '.jpg';
          const originalFileName = `${baseName}${extension}`;

          let croppedFile;
          try {
            croppedFile = new File([blob], originalFileName, {
              type: outMime,
              lastModified: Date.now()
            });
          } catch (fileErr) {
            blob.name = originalFileName;
            blob.lastModifiedDate = new Date();
            croppedFile = blob;
          }

          const previewUrl = URL.createObjectURL(blob);
          setIsProcessing(false);
          onApply(croppedFile, previewUrl);
        },
        outMime,
        outQuality
      );
    } catch (err) {
      console.error("Crop export error:", err);
      setIsProcessing(false);
      const reason = err?.message || 'Canvas export error';
      setImageError(`Crop processing failed: ${reason}. Please try again.`);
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
              {resolvedSrc && (
                <img
                  ref={imageRef}
                  crossOrigin="anonymous"
                  src={resolvedSrc}
                  alt="Crop preview target"
                  className="image-crop-target-img"
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    if (el && el.naturalWidth > 0) {
                      setNaturalSize({ width: el.naturalWidth, height: el.naturalHeight });
                      setImageLoaded(true);
                    }
                  }}
                  onError={(e) => {
                    console.error('Image load error in workspace:', e);
                    setImageError('Unable to display image in workspace. You may upload directly.');
                  }}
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
