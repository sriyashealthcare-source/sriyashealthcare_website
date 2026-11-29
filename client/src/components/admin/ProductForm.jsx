import React, { useState, useEffect, useRef } from 'react';
import { productService } from '../../services/productService';
import { resolveAssetUrl } from '../../utils/session';
import ImageCropModal from './ImageCropModal';

function formatSpecsToLines(specs = []) {
  if (!Array.isArray(specs)) return '';
  return specs
    .map(s => {
      if (typeof s === 'string') return s;
      if (s.name && s.value) return `${s.name}: ${s.value}`;
      return s.value || s.name || '';
    })
    .filter(Boolean)
    .join('\n');
}

export default function ProductForm({ initialData = null, onSubmit, submitting = false, onCancel }) {
  const isEdit = Boolean(initialData && initialData._id);

  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [useCustomCategory, setUseCustomCategory] = useState(false);

  const [name, setName] = useState('');
  const [brandId, setBrandId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [cardCategory, setCardCategory] = useState('');
  const [detailCategory, setDetailCategory] = useState('');
  const [shortSpecification, setShortSpecification] = useState('');
  const [description, setDescription] = useState('');
  const [featuresText, setFeaturesText] = useState('');
  const [specsText, setSpecsText] = useState('');
  const [appsText, setAppsText] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [displayOrder, setDisplayOrder] = useState('');

  // SEO Fields
  const [slug, setSlug] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [imageAlt, setImageAlt] = useState('');

  // Existing images (for edit mode)
  const [existingImages, setExistingImages] = useState([]);
  // Newly selected image files
  const [newImageFiles, setNewImageFiles] = useState([]);
  const [newImagePreviews, setNewImagePreviews] = useState([]);
  const [replaceAllImages, setReplaceAllImages] = useState(false);

  // Crop modal state for product images
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropTarget, setCropTarget] = useState(null);

  // Brochure PDF state
  const [existingBrochure, setExistingBrochure] = useState(null);
  const [removeBrochure, setRemoveBrochure] = useState(false);
  const [brochureFile, setBrochureFile] = useState(null);

  const [formError, setFormError] = useState('');
  const imageInputRef = useRef(null);
  const pdfInputRef = useRef(null);

  useEffect(() => {
    async function loadMeta() {
      try {
        const [bRes, cRes] = await Promise.all([
          productService.getAdminBrands(),
          productService.getAdminCategories()
        ]);
        const bList = bRes.brands || [];
        const cList = cRes.categories || [];
        setBrands(bList);
        setCategories(cList);

        if (!isEdit && bList.length > 0 && !brandId) {
          const defaultBrandId = String(bList[0]._id);
          setBrandId(defaultBrandId);
          const matchingCats = cList.filter(c => String(c.brand?._id || c.brand) === defaultBrandId);
          if (matchingCats.length > 0) {
            setCategoryId(String(matchingCats[0]._id));
          }
        }
      } catch (err) {
        console.error('Failed to load brands/categories for product form:', err);
      }
    }
    loadMeta();
  }, [isEdit]);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      const bId = String(initialData.brand?._id || initialData.brand || '');
      const cId = String(initialData.category?._id || initialData.category || '');
      const sId = String(initialData.subcategory?._id || initialData.subcategory || '');
      setBrandId(bId);
      setCategoryId(cId);
      setSubcategoryId(sId);
      setCardCategory(initialData.cardCategory || '');
      setDetailCategory(initialData.detailCategory || '');
      setShortSpecification(initialData.shortSpecification || '');
      setDescription(initialData.description || '');
      setFeaturesText((initialData.features || []).join('\n'));
      setSpecsText(formatSpecsToLines(initialData.specifications || []));
      setAppsText((initialData.applications || []).join('\n'));
      setIsActive(initialData.isActive !== false);
      setDisplayOrder(initialData.displayOrder !== undefined ? String(initialData.displayOrder) : '');
      setSlug(initialData.slug || '');
      setSeoTitle(initialData.seoTitle || '');
      setSeoDescription(initialData.seoDescription || '');
      setImageAlt(initialData.imageAlt || initialData.images?.[0]?.alt || '');
      setExistingImages(initialData.images || []);
      setExistingBrochure(
        initialData.brochure && initialData.brochure.url ? initialData.brochure : null
      );
    }
  }, [initialData]);

  // Filter top-level main categories for selected brand
  const brandCategories = categories.filter(
    c => (!brandId || String(c.brand?._id || c.brand) === String(brandId)) && !c.parentCategory
  );

  // Subcategories available for currently selected category
  const availableSubcategories = categories.filter(
    c => String(c.parentCategory?._id || c.parentCategory) === String(categoryId)
  );

  const handleBrandChange = (nextBrandId) => {
    setBrandId(nextBrandId);
    const matching = categories.filter(
      c => String(c.brand?._id || c.brand) === String(nextBrandId) && !c.parentCategory
    );
    if (matching.length > 0) {
      setCategoryId(String(matching[0]._id));
      setSubcategoryId('');
      setUseCustomCategory(false);
    } else {
      setCategoryId('');
      setSubcategoryId('');
    }
  };

  const handleCategoryChange = (nextCatId) => {
    setCategoryId(nextCatId);
    const matchingSubs = categories.filter(
      c => String(c.parentCategory?._id || c.parentCategory) === String(nextCatId)
    );
    if (!matchingSubs.some(s => String(s._id) === String(subcategoryId))) {
      setSubcategoryId('');
    }
  };

  const handleNewImagesSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (imageInputRef.current) imageInputRef.current.value = '';

    const validFiles = [];
    for (const file of files) {
      if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
        setFormError('Only PNG, JPG, JPEG, and WEBP images are supported.');
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        setFormError(`Image "${file.name}" exceeds the 10 MB limit.`);
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    // Immediately open ImageCropModal for the first image in the selection batch
    const [first, ...rest] = validFiles;
    setCropTarget({
      src: first,
      name: first.name,
      mimeType: first.type,
      mode: 'new',
      queue: rest
    });
    setCropModalOpen(true);
    setFormError('');
  };

  const handleCropApply = (croppedFile, previewUrl) => {
    if (!cropTarget) {
      setCropModalOpen(false);
      return;
    }

    if (cropTarget.mode === 'new') {
      setNewImageFiles(prev => [...prev, croppedFile]);
      setNewImagePreviews(prev => [...prev, { name: croppedFile.name, url: previewUrl }]);

      // Check if there are further queued images in the multi-select batch
      if (cropTarget.queue && cropTarget.queue.length > 0) {
        const [next, ...rest] = cropTarget.queue;
        setCropTarget({
          src: next,
          name: next.name,
          mimeType: next.type,
          mode: 'new',
          queue: rest
        });
        return; // keeps modal open for the next file
      }
    } else if (cropTarget.mode === 'recrop-new') {
      const idx = cropTarget.index;
      setNewImageFiles(prev => prev.map((f, i) => i === idx ? croppedFile : f));
      setNewImagePreviews(prev => prev.map((p, i) => i === idx ? { name: croppedFile.name, url: previewUrl } : p));
    } else if (cropTarget.mode === 'recrop-existing') {
      const idx = cropTarget.index;
      const oldImg = existingImages[idx];
      const isPrimary = oldImg?.isPrimary;
      setExistingImages(prev => prev.filter((_, i) => i !== idx));
      setNewImageFiles(prev => [...prev, croppedFile]);
      setNewImagePreviews(prev => [...prev, { name: croppedFile.name, url: previewUrl, isPrimary }]);
    }

    setCropModalOpen(false);
    setCropTarget(null);
  };

  const handleCropCancel = () => {
    if (cropTarget && cropTarget.mode === 'new' && cropTarget.queue && cropTarget.queue.length > 0) {
      const [next, ...rest] = cropTarget.queue;
      setCropTarget({
        src: next,
        name: next.name,
        mimeType: next.type,
        mode: 'new',
        queue: rest
      });
      return;
    }
    setCropModalOpen(false);
    setCropTarget(null);
  };

  const handleRecropExisting = (idx) => {
    const img = existingImages[idx];
    if (!img) return;
    setCropTarget({
      src: resolveAssetUrl(img.url),
      name: img.url.split('/').pop() || 'product.jpg',
      mimeType: 'image/jpeg',
      mode: 'recrop-existing',
      index: idx
    });
    setCropModalOpen(true);
  };

  const handleRecropNew = (idx) => {
    const item = newImagePreviews[idx];
    const file = newImageFiles[idx];
    if (!item) return;
    setCropTarget({
      src: item.url,
      name: item.name,
      mimeType: file?.type || 'image/jpeg',
      mode: 'recrop-new',
      index: idx
    });
    setCropModalOpen(true);
  };

  const removeNewImageAt = (index) => {
    setNewImageFiles(prev => prev.filter((_, i) => i !== index));
    setNewImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const removeExistingImageAt = (index) => {
    setExistingImages(prev => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length > 0 && !next.some(img => img.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next;
    });
  };

  const setPrimaryExistingImage = (index) => {
    setExistingImages(prev =>
      prev.map((img, i) => ({
        ...img,
        isPrimary: i === index
      }))
    );
  };

  const handleBrochureSelect = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setFormError('Only PDF files (.pdf) are allowed for brochures.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setFormError('Brochure PDF exceeds the 15 MB size limit.');
      return;
    }
    setBrochureFile(file);
    setRemoveBrochure(false);
    setFormError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');

    const cleanName = name.trim();
    const resolvedCategory = useCustomCategory ? customCategoryName.trim() : categoryId;

    if (!cleanName) {
      setFormError('Product name is required.');
      return;
    }
    if (!brandId) {
      setFormError('Please select a brand.');
      return;
    }
    if (!resolvedCategory) {
      setFormError('Please select or enter a category.');
      return;
    }

    const formData = new FormData();
    formData.append('name', cleanName);
    formData.append('brand', brandId);
    formData.append('category', resolvedCategory);
    formData.append('subcategory', subcategoryId || '');
    formData.append('cardCategory', cardCategory.trim());
    formData.append('detailCategory', detailCategory.trim());
    formData.append('shortSpecification', shortSpecification.trim());
    formData.append('description', description.trim());
    formData.append('features', featuresText);
    formData.append('specifications', specsText);
    formData.append('applications', appsText);
    formData.append('isActive', String(isActive));
    if (displayOrder !== '') {
      formData.append('displayOrder', String(displayOrder));
    }

    formData.append('slug', slug.trim());
    formData.append('seoTitle', seoTitle.trim());
    formData.append('seoDescription', seoDescription.trim());
    formData.append('imageAlt', imageAlt.trim());

    if (isEdit) {
      formData.append('existingImages', JSON.stringify(existingImages));
      formData.append('replaceAllImages', String(replaceAllImages));
      if (removeBrochure) {
        formData.append('removeBrochure', 'true');
      }
    }

    newImageFiles.forEach(file => {
      formData.append('images', file);
    });

    if (brochureFile) {
      formData.append('brochure', brochureFile);
    }

    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="admin-card">
      {formError && (
        <div
          role="alert"
          style={{
            background: 'var(--status-danger-bg)',
            color: 'var(--status-danger)',
            padding: '12px 16px',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '20px',
            fontSize: '0.88rem',
            fontWeight: 500
          }}
        >
          {formError}
        </div>
      )}

      <div className="admin-form-grid">
        <div className="admin-field">
          <label htmlFor="pf-name">Product Name *</label>
          <input
            id="pf-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. I-Col™ or GORE® BIO-A® Tissue Reinforcement"
            required
          />
        </div>

        <div className="admin-field">
          <label htmlFor="pf-brand">Brand *</label>
          <select
            id="pf-brand"
            value={brandId}
            onChange={(e) => handleBrandChange(e.target.value)}
            required
          >
            <option value="">Select Brand...</option>
            {brands.map((b) => (
              <option key={b._id} value={b._id}>
                {b.icon} {b.name} {!b.isActive ? '(Inactive)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="admin-form-grid">
        <div className="admin-field">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label htmlFor="pf-category">Category Section *</label>
            <button
              type="button"
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--gold-deep)',
                fontSize: '0.74rem',
                fontWeight: 600,
                cursor: 'pointer',
                marginBottom: '4px'
              }}
              onClick={() => setUseCustomCategory(!useCustomCategory)}
            >
              {useCustomCategory ? 'Choose Existing Category' : '+ New Category Name'}
            </button>
          </div>

          {useCustomCategory ? (
            <input
              id="pf-category"
              type="text"
              value={customCategoryName}
              onChange={(e) => setCustomCategoryName(e.target.value)}
              placeholder="Enter new category name (e.g. Synthetic Absorbable Sutures)"
              required
            />
          ) : (
            <select
              id="pf-category"
              value={categoryId}
              onChange={(e) => handleCategoryChange(e.target.value)}
              required
            >
              <option value="">Select Category...</option>
              {brandCategories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} {!c.isActive ? '(Inactive)' : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="admin-field">
          <label htmlFor="pf-card-cat">Card Subtitle Tag</label>
          <input
            id="pf-card-cat"
            type="text"
            value={cardCategory}
            onChange={(e) => setCardCategory(e.target.value)}
            placeholder="e.g. Braided · Polyglycolic Acid"
          />
          <div className="admin-field-hint">Displayed above the product title on catalogue cards.</div>
        </div>
      </div>

      {/* DYNAMIC SUBCATEGORY SELECTOR */}
      {!useCustomCategory && availableSubcategories.length > 0 && (
        <div className="admin-field" style={{ marginBottom: '18px' }}>
          <label htmlFor="pf-subcategory" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Subcategory (Optional)</span>
            <span style={{ fontSize: '0.74rem', color: 'var(--gold-deep)', fontWeight: 600 }}>
              {availableSubcategories.length} subcategories available under this section
            </span>
          </label>
          <select
            id="pf-subcategory"
            value={subcategoryId}
            onChange={(e) => setSubcategoryId(e.target.value)}
          >
            <option value="">-- No Subcategory (Assign Directly to Main Category) --</option>
            {availableSubcategories.map((sub) => (
              <option key={sub._id} value={sub._id}>
                {sub.name} {!sub.isActive ? '(Inactive)' : ''}
              </option>
            ))}
          </select>
          <div className="admin-field-hint">
            Assigning a subcategory allows users to filter products specifically under this section on the customer catalogue.
          </div>
        </div>
      )}

      <div className="admin-form-grid">
        <div className="admin-field">
          <label htmlFor="pf-short-spec">Short Specification (Card Summary)</label>
          <input
            id="pf-short-spec"
            type="text"
            value={shortSpecification}
            onChange={(e) => setShortSpecification(e.target.value)}
            placeholder="e.g. PGA · Coated · Absorption 60–75 Days"
          />
        </div>

        <div className="admin-field">
          <label htmlFor="pf-detail-cat">Detail Page Category Header</label>
          <input
            id="pf-detail-cat"
            type="text"
            value={detailCategory}
            onChange={(e) => setDetailCategory(e.target.value)}
            placeholder="e.g. Synthetic Absorbable Suture · Braided · Polyglycolic Acid"
          />
        </div>
      </div>

      <div className="admin-field">
        <label htmlFor="pf-desc">Full Product Description</label>
        <textarea
          id="pf-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Comprehensive clinical and technical product description..."
          rows={4}
        />
      </div>

      {/* Product Images Section */}
      <div className="admin-field">
        <label>Product Images (Main Image &amp; Gallery)</label>
        <div
          className="admin-upload-dropzone"
          onClick={() => imageInputRef.current && imageInputRef.current.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              imageInputRef.current && imageInputRef.current.click();
            }
          }}
        >
          <div style={{ fontSize: '1.5rem', marginBottom: '6px' }}>🖼️</div>
          <div style={{ fontWeight: 600, color: 'var(--ink)', fontSize: '0.9rem' }}>
            Click to select product image(s)
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-mute)', marginTop: '4px' }}>
            Supports PNG, JPG, WEBP up to 10 MB each. First or Primary image appears on the product card.
          </div>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp"
            multiple
            style={{ display: 'none' }}
            onChange={handleNewImagesSelect}
          />
        </div>

        {isEdit && existingImages.length > 0 && newImageFiles.length > 0 && (
          <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <input
              id="pf-replace-imgs"
              type="checkbox"
              checked={replaceAllImages}
              onChange={(e) => setReplaceAllImages(e.target.checked)}
            />
            <label htmlFor="pf-replace-imgs" style={{ margin: 0, textTransform: 'none', fontSize: '0.82rem' }}>
              Replace all existing images with the newly uploaded image(s)
            </label>
          </div>
        )}

        {/* Existing Images Grid */}
        {existingImages.length > 0 && !replaceAllImages && (
          <div style={{ marginTop: '14px' }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-mute)', marginBottom: '6px' }}>
              Current Product Images ({existingImages.length}):
            </div>
            <div className="admin-image-preview-grid">
              {existingImages.map((img, idx) => (
                <div
                  key={`${img.url}-${idx}`}
                  className={`admin-image-preview-item ${img.isPrimary ? 'primary' : ''}`}
                >
                  <img src={resolveAssetUrl(img.url)} alt={`Existing ${idx + 1}`} />
                  <div className="admin-image-actions">
                    <button
                      type="button"
                      className="adm-btn adm-btn-secondary adm-btn-sm"
                      style={{ padding: '2px 6px', fontSize: '0.65rem' }}
                      onClick={() => handleRecropExisting(idx)}
                      title="Re-crop and adjust framing"
                    >
                      ✂️ Re-crop
                    </button>
                    {img.isPrimary ? (
                      <span className="admin-image-badge">Primary</span>
                    ) : (
                      <button
                        type="button"
                        className="adm-btn adm-btn-secondary adm-btn-sm"
                        style={{ padding: '2px 6px', fontSize: '0.65rem' }}
                        onClick={() => setPrimaryExistingImage(idx)}
                      >
                        Set Main
                      </button>
                    )}
                    <button
                      type="button"
                      className="adm-btn adm-btn-danger adm-btn-sm"
                      style={{ padding: '2px 6px', fontSize: '0.65rem' }}
                      onClick={() => removeExistingImageAt(idx)}
                      title="Remove image"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* New Image Previews Grid */}
        {newImagePreviews.length > 0 && (
          <div style={{ marginTop: '14px' }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--status-success)', marginBottom: '6px' }}>
              New Images Ready to Upload ({newImagePreviews.length}):
            </div>
            <div className="admin-image-preview-grid">
              {newImagePreviews.map((item, idx) => (
                <div key={`${item.name}-${idx}`} className="admin-image-preview-item">
                  <img src={item.url} alt={item.name} />
                  <div className="admin-image-actions">
                    <button
                      type="button"
                      className="adm-btn adm-btn-secondary adm-btn-sm"
                      style={{ padding: '2px 6px', fontSize: '0.65rem' }}
                      onClick={() => handleRecropNew(idx)}
                      title="Re-crop and adjust framing"
                    >
                      ✂️ Re-crop
                    </button>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        color: 'var(--text-mute)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {item.name}
                    </span>
                    <button
                      type="button"
                      className="adm-btn adm-btn-danger adm-btn-sm"
                      style={{ padding: '2px 6px', fontSize: '0.65rem' }}
                      onClick={() => removeNewImageAt(idx)}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Features, Specifications, Applications */}
      <div className="admin-field">
        <label htmlFor="pf-features">Key Features (One per line)</label>
        <textarea
          id="pf-features"
          value={featuresText}
          onChange={(e) => setFeaturesText(e.target.value)}
          placeholder={'High initial strength with moderated absorption kinetics\nExcellent knot reliability and security\nHigh biocompatibility — minimal tissue reaction'}
          rows={5}
        />
      </div>

      <div className="admin-form-grid">
        <div className="admin-field">
          <label htmlFor="pf-specs">Technical Specifications (One per line, e.g. Label: Value)</label>
          <textarea
            id="pf-specs"
            value={specsText}
            onChange={(e) => setSpecsText(e.target.value)}
            placeholder={'Material: Polyglycolic Acid (PGA) — Braided\nOptimal Strength Duration: 28–35 Days\nTotal Absorption Time: 60–75 Days'}
            rows={5}
          />
        </div>

        <div className="admin-field">
          <label htmlFor="pf-apps">Applications / Clinical Uses (One per line)</label>
          <textarea
            id="pf-apps"
            value={appsText}
            onChange={(e) => setAppsText(e.target.value)}
            placeholder={'Bowel Anastomosis\nCholecystectomy\nAppendectomy\nHysterectomy'}
            rows={5}
          />
        </div>
      </div>

      {/* Brochure PDF Management */}
      <div className="admin-form-grid">
        <div className="admin-field">
          <label>Product Brochure (PDF, Optional)</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="adm-btn adm-btn-secondary adm-btn-sm"
              onClick={() => pdfInputRef.current && pdfInputRef.current.click()}
            >
              📄 {existingBrochure || brochureFile ? 'Replace Brochure PDF' : 'Upload Brochure PDF'}
            </button>
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf"
              style={{ display: 'none' }}
              onChange={handleBrochureSelect}
            />

            {brochureFile && (
              <span style={{ fontSize: '0.82rem', color: 'var(--status-success)', fontWeight: 500 }}>
                Selected: {brochureFile.name}
                <button
                  type="button"
                  style={{
                    marginLeft: '8px',
                    background: 'none',
                    border: 'none',
                    color: 'var(--status-danger)',
                    cursor: 'pointer'
                  }}
                  onClick={() => setBrochureFile(null)}
                >
                  Remove
                </button>
              </span>
            )}

            {!brochureFile && existingBrochure && !removeBrochure && (
              <span style={{ fontSize: '0.82rem', color: 'var(--text-dark)' }}>
                Current:{' '}
                <a
                  href={resolveAssetUrl(existingBrochure.url)}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--gold-deep)', fontWeight: 600 }}
                >
                  {existingBrochure.filename || 'View Brochure PDF'}
                </a>
                <button
                  type="button"
                  style={{
                    marginLeft: '10px',
                    background: 'none',
                    border: 'none',
                    color: 'var(--status-danger)',
                    cursor: 'pointer',
                    fontSize: '0.78rem',
                    fontWeight: 600
                  }}
                  onClick={() => setRemoveBrochure(true)}
                >
                  Remove PDF
                </button>
              </span>
            )}

            {removeBrochure && (
              <span style={{ fontSize: '0.8rem', color: 'var(--status-danger)' }}>
                Brochure will be removed upon saving.{' '}
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', textDecoration: 'underline', cursor: 'pointer' }}
                  onClick={() => setRemoveBrochure(false)}
                >
                  Undo
                </button>
              </span>
            )}
          </div>
        </div>

        <div className="admin-form-grid" style={{ gap: '12px' }}>
          <div className="admin-field">
            <label htmlFor="pf-status">Visibility Status</label>
            <select
              id="pf-status"
              value={isActive ? 'active' : 'inactive'}
              onChange={(e) => setIsActive(e.target.value === 'active')}
            >
              <option value="active">Active (Visible on Website)</option>
              <option value="inactive">Inactive (Hidden from Public)</option>
            </select>
          </div>

          <div className="admin-field">
            <label htmlFor="pf-order">Display Order</label>
            <input
              id="pf-order"
              type="number"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
              placeholder="Auto"
            />
          </div>
        </div>

        {/* ─── SEARCH ENGINE OPTIMISATION (SEO) SECTION ─── */}
        <div style={{ marginTop: '28px', paddingTop: '20px', borderTop: '1px solid rgba(169, 130, 44, 0.2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <span style={{ fontSize: '1.2rem' }}>🌐</span>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--ink)' }}>
              Search Engine Optimisation (SEO) &amp; Google Preview
            </h3>
          </div>
          <p style={{ margin: '0 0 16px', fontSize: '0.82rem', color: 'var(--text-mute)' }}>
            Customize how this product appears on Google and in browser tabs. Leave fields blank to automatically use standard formatted fallbacks.
          </p>

          {/* Google SERP Snippet Preview */}
          <div style={{
            background: '#FFFFFF',
            border: '1px solid #DFE1E5',
            borderRadius: '10px',
            padding: '16px 18px',
            marginBottom: '20px',
            fontFamily: 'arial, sans-serif'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <img src="/favicon.png" alt="" width="16" height="16" style={{ borderRadius: '50%' }} />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '13px', color: '#202124', fontWeight: 500, lineHeight: 1.2 }}>
                  Sriyas Healthcare
                </span>
                <span style={{ fontSize: '11px', color: '#4D5156', lineHeight: 1.2 }}>
                  https://sriyashealthcare.com/products/
                  {brands.find(b => String(b._id) === String(brandId))?.slug || 'partner'}
                  /{slug || (name ? name.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'product-slug')}
                </span>
              </div>
            </div>

            <div style={{ fontSize: '17px', color: '#1A0DAB', lineHeight: 1.3, marginBottom: '4px', cursor: 'pointer' }}>
              {seoTitle || (name ? `${name} | ${brands.find(b => String(b._id) === String(brandId))?.name || 'Partner'} | Sriyas Healthcare` : 'Product Title | Sriyas Healthcare')}
            </div>

            <div style={{ fontSize: '13px', color: '#4D5156', lineHeight: 1.45 }}>
              {seoDescription || (description ? `${name || 'Product'}: ${description.slice(0, 140)}...` : 'Explore technical specifications, indications, and hospital enquiries from Sriyas Healthcare.')}
            </div>
          </div>

          <div className="admin-form-grid">
            <div className="admin-field">
              <label htmlFor="pf-seo-title">
                Custom SEO Title (Optional)
                <span style={{ float: 'right', fontSize: '0.74rem', color: 'var(--text-mute)' }}>
                  {seoTitle.length} chars (40–60 optimal)
                </span>
              </label>
              <input
                id="pf-seo-title"
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder={name ? `${name} | ${brands.find(b => String(b._id) === String(brandId))?.name || 'Partner'} | Sriyas Healthcare` : 'e.g. I-Col™ Surgical Suture | Peters Surgical | Sriyas Healthcare'}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="pf-slug">
                Custom URL Slug
              </label>
              <input
                id="pf-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, ''))}
                placeholder={name ? name.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'auto-generated-from-name'}
              />
            </div>
          </div>

          <div className="admin-form-grid" style={{ marginTop: '12px' }}>
            <div className="admin-field">
              <label htmlFor="pf-seo-desc">
                Custom Meta Description (Optional)
                <span style={{ float: 'right', fontSize: '0.74rem', color: 'var(--text-mute)' }}>
                  {seoDescription.length} chars (120–160 optimal)
                </span>
              </label>
              <textarea
                id="pf-seo-desc"
                rows={2}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="Brief summary for Google search results. If empty, the product description will be used automatically."
              />
            </div>

            <div className="admin-field">
              <label htmlFor="pf-image-alt">
                Primary Image Alt Text (Accessibility &amp; SEO)
              </label>
              <input
                id="pf-image-alt"
                type="text"
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                placeholder={name ? `${name} surgical medical packaging` : 'Descriptive alt text for product photo'}
              />
              <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--text-mute)' }}>
                Describes the product visually for Google Image Search and screen readers.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '12px',
          marginTop: '20px',
          paddingTop: '18px',
          borderTop: '1px solid rgba(169, 130, 44, 0.16)'
        }}
      >
        {onCancel && (
          <button
            type="button"
            className="adm-btn adm-btn-secondary"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </button>
        )}
        <button type="submit" className="adm-btn adm-btn-primary" disabled={submitting}>
          {submitting
            ? 'Saving Product...'
            : isEdit
            ? 'Save Product Changes'
            : 'Publish Product'}
        </button>
      </div>

      <ImageCropModal
        isOpen={cropModalOpen}
        imageSrc={cropTarget?.src}
        fileName={cropTarget?.name || 'product.jpg'}
        mimeType={cropTarget?.mimeType || 'image/jpeg'}
        targetContext="product"
        title={
          cropTarget?.mode === 'new' && cropTarget?.queue?.length > 0
            ? `Crop Product Image (${cropTarget.name}) [${cropTarget.queue.length} more in queue]`
            : `Crop & Frame Product Image (${cropTarget?.name || 'Image'})`
        }
        onApply={handleCropApply}
        onCancel={handleCropCancel}
      />
    </form>
  );
}

