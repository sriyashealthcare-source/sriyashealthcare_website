import React from 'react';
import ImageUploadField from './ImageUploadField';

const DEFAULT_HERO_BG = {
  id: 'hero-bg-group-delegation',
  url: 'https://res.cloudinary.com/pgjzw0zu/image/upload/v1795106414/sriyas-healthcare/general/file_dmyw9r.jpg',
  publicId: 'sriyas-healthcare/general/file_dmyw9r',
  alt: 'Sriyas Healthcare leadership and global partner delegation',
  caption: 'Global Manufacturer Alliances & Corporate Delegation',
  focalPoint: 'center center',
  aspectRatio: '16/9',
  displayOrder: 1,
  isActive: true
};

export default function HeroEditorPanel({ hero = {}, onChange }) {
  const updateField = (key, value) => {
    onChange({ ...hero, [key]: value });
  };

  // Pre-populate/preserve existing group photo as Image #1 if backgroundImages is empty or uninitialized
  const backgroundImages = Array.isArray(hero.backgroundImages)
    ? hero.backgroundImages
    : hero.backgroundImage?.url
      ? [
          {
            id: 'hero-bg-default',
            ...hero.backgroundImage,
            caption: hero.backgroundImage.alt || 'Global Manufacturer Alliances & Corporate Delegation',
            displayOrder: 1,
            isActive: true
          }
        ]
      : [DEFAULT_HERO_BG];

  const updateImages = (nextImages) => {
    const sorted = nextImages.map((img, idx) => ({
      ...img,
      displayOrder: idx + 1
    }));
    onChange({
      ...hero,
      backgroundImages: sorted,
      backgroundImage: sorted[0] || {}
    });
  };

  const updateImage = (index, patch) => {
    const next = backgroundImages.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item
    );
    updateImages(next);
  };

  const addImage = () => {
    const next = [
      ...backgroundImages,
      {
        id: `hero-bg-${Date.now()}`,
        url: '',
        publicId: '',
        mobileUrl: '',
        mobilePublicId: '',
        alt: '',
        caption: `Hero Slide #${backgroundImages.length + 1}`,
        focalPoint: 'center center',
        aspectRatio: '16/9',
        displayOrder: backgroundImages.length + 1,
        isActive: true
      }
    ];
    updateImages(next);
  };

  const moveImage = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= backgroundImages.length) return;
    const next = [...backgroundImages];
    [next[index], next[target]] = [next[target], next[index]];
    updateImages(next);
  };

  const removeImage = (index) => {
    const next = backgroundImages.filter((_, idx) => idx !== index);
    updateImages(next);
  };

  return (
    <div className="admin-card hp-editor-panel">
      <div className="admin-card-header">
        <div>
          <h3>Hero Section &amp; Brand Transformation</h3>
          <p className="hp-panel-desc">
            Controls the initial viewport lockup shown at page top, the background slideshow gallery, and the brand mark that moves seamlessly into the top-left navbar on scroll.
          </p>
        </div>
        <span className="status-badge status-resolved">Always First</span>
      </div>

      <div className="hp-form-stack">
        <ImageUploadField
          label="Hero Emblem / Brand Logo"
          value={hero.logo}
          onChange={(nextLogo) => updateField('logo', nextLogo)}
          allowMobileVariant={false}
          showPresentationControls={false}
          hint="Transparent PNG or crisp SVG logo recommended (synchronized cleanly with the docked navbar logo)."
        />

        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="hero-companyName">Primary Brand Wordmark</label>
            <input
              id="hero-companyName"
              type="text"
              value={hero.companyName || ''}
              onChange={(e) => updateField('companyName', e.target.value)}
              placeholder="SRIYAS HEALTHCARE"
            />
          </div>

          <div className="admin-field">
            <label htmlFor="hero-companySubtitle">Company Subtitle</label>
            <input
              id="hero-companySubtitle"
              type="text"
              value={hero.companySubtitle || ''}
              onChange={(e) => updateField('companySubtitle', e.target.value)}
              placeholder="PVT LTD"
            />
          </div>
        </div>

        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="hero-tagline">Hero Tagline</label>
            <input
              id="hero-tagline"
              type="text"
              value={hero.tagline || ''}
              onChange={(e) => updateField('tagline', e.target.value)}
              placeholder="Empowering Healthcare with Care and Innovation."
            />
          </div>

          <div className="admin-field">
            <label htmlFor="hero-values">Core Values Line</label>
            <input
              id="hero-values"
              type="text"
              value={hero.valuesText || ''}
              onChange={(e) => updateField('valuesText', e.target.value)}
              placeholder="CARE · TRUST · INNOVATION"
            />
          </div>
        </div>

        <div className="admin-field">
          <label htmlFor="hero-supportingIntro">Supporting Hero Intro</label>
          <textarea
            id="hero-supportingIntro"
            rows={2}
            value={hero.supportingIntro || ''}
            onChange={(e) => updateField('supportingIntro', e.target.value)}
            placeholder="Concise introduction shown beneath the company tagline."
          />
        </div>

        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="hero-ctaText">Primary Button Text</label>
            <input
              id="hero-ctaText"
              type="text"
              value={hero.ctaText || ''}
              onChange={(e) => updateField('ctaText', e.target.value)}
              placeholder="Explore Sriyas"
            />
          </div>

          <div className="admin-field">
            <label htmlFor="hero-ctaLink">Primary Button Link</label>
            <input
              id="hero-ctaLink"
              type="text"
              value={hero.ctaLink || ''}
              onChange={(e) => updateField('ctaLink', e.target.value)}
              placeholder="#about-sriyas"
            />
          </div>
        </div>

        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="hero-secCtaText">Secondary Button Text</label>
            <input
              id="hero-secCtaText"
              type="text"
              value={hero.secondaryCtaText || ''}
              onChange={(e) => updateField('secondaryCtaText', e.target.value)}
              placeholder="Explore Products"
            />
          </div>

          <div className="admin-field">
            <label htmlFor="hero-secCtaLink">Secondary Button Link</label>
            <input
              id="hero-secCtaLink"
              type="text"
              value={hero.secondaryCtaLink || ''}
              onChange={(e) => updateField('secondaryCtaLink', e.target.value)}
              placeholder="/products"
            />
          </div>
        </div>

        <div className="hp-toggle-row">
          <label className="hp-checkbox-pill">
            <input
              type="checkbox"
              checked={hero.showTagline !== false}
              onChange={(e) => updateField('showTagline', e.target.checked)}
            />
            <span>Show Tagline</span>
          </label>

          <label className="hp-checkbox-pill">
            <input
              type="checkbox"
              checked={hero.showValues !== false}
              onChange={(e) => updateField('showValues', e.target.checked)}
            />
            <span>Show Core Values Line</span>
          </label>

          <label className="hp-checkbox-pill">
            <input
              type="checkbox"
              checked={hero.showSecondaryCta !== false}
              onChange={(e) => updateField('showSecondaryCta', e.target.checked)}
            />
            <span>Show Secondary CTA Button</span>
          </label>
        </div>

        {/* Multi-Image Hero Background Slideshow Gallery */}
        <div className="hp-subcollection">
          <div className="hp-subcollection-header">
            <div>
              <h4>Hero Background Slideshow Gallery ({backgroundImages.length})</h4>
              <p className="hp-field-hint">
                Manage multiple hero background photos (4, 5, or more). Images cycle seamlessly in an alternating <strong>Photo (3s) → Clean White Background (3s)</strong> loop with smooth 1.1s crossfades.
              </p>
            </div>
            <button
              type="button"
              className="adm-btn adm-btn-secondary adm-btn-sm"
              onClick={addImage}
            >
              + Add Slideshow Photo
            </button>
          </div>

          {backgroundImages.length === 0 && (
            <p className="hp-empty-note">
              No slideshow photos configured. The hero section will display the clean warm-white background continuously. Click &quot;+ Add Slideshow Photo&quot; to add background images.
            </p>
          )}

          <div className="hp-repeater-list">
            {backgroundImages.map((item, idx) => (
              <div key={item.id || idx} className="hp-repeater-item">
                <div className="hp-repeater-top">
                  <strong>
                    Image #{idx + 1}: {item.caption || item.alt || 'Hero Background Photo'}
                  </strong>
                  <div className="hp-repeater-actions">
                    <label className="hp-inline-check">
                      <input
                        type="checkbox"
                        checked={item.isActive !== false}
                        onChange={(e) => updateImage(idx, { isActive: e.target.checked })}
                      />
                      <span>Active</span>
                    </label>
                    <button
                      type="button"
                      className="adm-btn adm-btn-ghost adm-btn-sm"
                      onClick={() => moveImage(idx, -1)}
                      disabled={idx === 0}
                      title="Move Up"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn-ghost adm-btn-sm"
                      onClick={() => moveImage(idx, 1)}
                      disabled={idx === backgroundImages.length - 1}
                      title="Move Down"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn-danger adm-btn-sm"
                      onClick={() => removeImage(idx)}
                      title="Delete Image"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="admin-form-grid" style={{ marginBottom: '12px' }}>
                  <div className="admin-field">
                    <label>Photo Caption / Label</label>
                    <input
                      type="text"
                      value={item.caption || ''}
                      onChange={(e) => updateImage(idx, { caption: e.target.value })}
                      placeholder="e.g., Global Partner Delegation, Clinical Operations"
                    />
                  </div>
                  <div className="admin-field">
                    <label>Alt Description</label>
                    <input
                      type="text"
                      value={item.alt || ''}
                      onChange={(e) => updateImage(idx, { alt: e.target.value })}
                      placeholder="e.g., Sriyas Healthcare leadership and medical partners"
                    />
                  </div>
                </div>

                <ImageUploadField
                  compact
                  label="Slideshow Photograph"
                  defaultAspectRatio="16/9"
                  value={{
                    url: item.url,
                    publicId: item.publicId,
                    mobileUrl: item.mobileUrl,
                    mobilePublicId: item.mobilePublicId,
                    alt: item.alt || item.caption,
                    focalPoint: item.focalPoint || 'center center',
                    aspectRatio: item.aspectRatio || '16/9'
                  }}
                  onChange={(media) =>
                    updateImage(idx, {
                      url: media.url,
                      publicId: media.publicId,
                      mobileUrl: media.mobileUrl,
                      mobilePublicId: media.mobilePublicId,
                      alt: media.alt || item.alt,
                      focalPoint: media.focalPoint,
                      aspectRatio: media.aspectRatio
                    })
                  }
                  hint="Upload an image file or choose from Media Library. Renders with soft washed overlay behind hero text so typography stays 100% crisp."
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
