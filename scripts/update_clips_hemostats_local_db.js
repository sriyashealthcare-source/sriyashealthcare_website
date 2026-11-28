const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'server', 'data', 'sriyas_db.runtime.json');
const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));

// 1. Locate categories
const clipsCat = db.Category.find(
  (c) => c._id === '0253e8f08797c3442991fdf9' || c.slug === 'clips-appliers' || c.slug === 'dolphin-clips'
);
if (clipsCat) {
  clipsCat.name = 'Dolphin Clips';
  clipsCat.slug = 'dolphin-clips';
  clipsCat.heroTitle = 'Dolphin Clips · Polymer & Titanium Vessel Ligation';
  clipsCat.description =
    'High-performance polymer and titanium ligation clips and precision appliers for open and laparoscopic vessel occlusion.';
  clipsCat.hasSubcategories = false;
  clipsCat.has_subcategories = false;
  clipsCat.isActive = true;
  console.log('Updated Clips category:', clipsCat._id, clipsCat.name, clipsCat.slug);
}

const hemoCat = db.Category.find(
  (c) => c._id === 'f515990209fc6279fc35c395' || c.slug === 'hemostats' || c.slug === 'dolphin-hemostats'
);
if (hemoCat) {
  hemoCat.name = 'Dolphin Hemostats';
  hemoCat.slug = 'dolphin-hemostats';
  hemoCat.heroTitle = 'Dolphin Hemostats · Absorbable Hemostats & Bone Wax';
  hemoCat.description =
    'Advanced oxidized regenerated cellulose absorbable hemostats and sterile bone wax for rapid operative bleeding control.';
  hemoCat.hasSubcategories = false;
  hemoCat.has_subcategories = false;
  hemoCat.isActive = true;
  console.log('Updated Hemostats category:', hemoCat._id, hemoCat.name, hemoCat.slug);
}

// 2. Locate and update products
const clipsCatId = clipsCat ? clipsCat._id : '0253e8f08797c3442991fdf9';
const hemoCatId = hemoCat ? hemoCat._id : 'f515990209fc6279fc35c395';

const polyloc = db.Product.find((p) => p.slug === 'polymer-clips');
if (polyloc) {
  polyloc.name = 'Polyloc® · Polymer Ligation Clips';
  polyloc.category = clipsCatId;
  polyloc.subcategory = null;
  polyloc.cardCategory = 'CLIPS & APPLIERS · Polymer Vessel Ligation';
  polyloc.detailCategory = 'CLIPS & APPLIERS · Preloaded Vessel & Duct Occlusion';
  polyloc.shortSpecification = 'Preloaded Single-Use Applier · Non-Absorbable Polymer · Visual Indicator';
  polyloc.description =
    'POLYLOC Ligation Clips (Preloaded) are sterile, single-use surgical ligation clips engineered for precise vessel and tubular structure occlusion in general and laparoscopic procedures. Delivered through an integrated, controlled applier assembly featuring a visual clip indicator, jaws for clip placement, and manual handles for actuation.';
  polyloc.isActive = true;
  polyloc.images = [
    {
      url: '/images/products/dolphin-sutures/polymer-clips.png',
      publicId: 'dolphin-sutures-polymer-clips',
      isPrimary: true,
      alt: 'Polyloc® · Polymer Ligation Clips'
    },
    {
      url: '/images/products/dolphin-sutures/polymer-clips.webp',
      publicId: 'dolphin-sutures-polymer-clips-applier',
      isPrimary: false,
      alt: 'Polyloc® Polymer Clip Applier View'
    }
  ];
  polyloc.specifications = [
    { name: 'Material', value: 'Medical-grade non-absorbable polymer' },
    { name: 'Delivery Mechanism', value: 'Integrated sterile single-use preloaded applier with sequential clip advancement' },
    { name: 'Visual Indicator', value: 'Integrated clip indicator for tracking deployment and remaining count' },
    { name: 'Vessel Size Range', value: 'Medium, Medium-Large, Large vessel and duct occlusion' },
    { name: 'Sterilization', value: 'Ethylene Oxide (EO) / Gamma Radiation' },
    { name: 'Indications', value: 'Vessel and tubular structure occlusion in general and laparoscopic surgery' },
    { name: 'Packaging', value: 'Sterile, single-use preloaded applier per pouch' }
  ];
  polyloc.features = [
    'Preloaded sterile system removing separate clip loading requirements in the OR',
    'Controlled sequential delivery for repeatable, secure clip placement',
    'Non-absorbable polymer providing durable mechanical occlusion of vessels and tubular structures',
    'Integrated applier assembly with jaws, guidance shaft, and ergonomic actuation handles',
    'Visual clip indicator providing real-time feedback on clip advancement and empty status',
    'Suitable for open surgical procedures and minimally invasive laparoscopic surgery'
  ];
  console.log('Updated Polyloc product:', polyloc.name, 'cat:', polyloc.category);
}

const tiloc = db.Product.find((p) => p.slug === 'titanium-clips');
if (tiloc) {
  tiloc.name = 'Tiloc® · Titanium Ligation Clips';
  tiloc.category = clipsCatId;
  tiloc.subcategory = null;
  tiloc.cardCategory = 'CLIPS & APPLIERS · Titanium Vessel Ligation';
  tiloc.detailCategory = 'CLIPS & APPLIERS · Radiopaque Vessel & Tubular Occlusion';
  tiloc.shortSpecification = 'Medical-Grade Pure Titanium · 4 Colour-Coded Sizes · Open & Laparoscopic Appliers';
  tiloc.description =
    'TILOC Titanium Ligation Clips are medical-grade, non-absorbable, radiopaque titanium clips designed for secure ligation of vessels and tubular structures across general, laparoscopic, urological, gynaecological, and orthopaedic surgery. Supplied in four colour-coded sizes with matching open and laparoscopic clip appliers.';
  tiloc.isActive = true;
  tiloc.images = [
    {
      url: '/images/products/dolphin-sutures/titanium-clips.png',
      publicId: 'dolphin-sutures-titanium-clips',
      isPrimary: true,
      alt: 'Tiloc® · Titanium Ligation Clips'
    },
    {
      url: '/images/products/dolphin-sutures/titanium-clips.webp',
      publicId: 'dolphin-sutures-titanium-clips-medium-large',
      isPrimary: false,
      alt: 'Tiloc® Titanium Ligation Clips Medium-Large'
    },
    {
      url: '/images/products/dolphin-sutures/titanium-clips-appliers.webp',
      publicId: 'dolphin-sutures-titanium-clips-small',
      isPrimary: false,
      alt: 'Tiloc® Titanium Ligation Clips Small & Appliers'
    }
  ];
  tiloc.specifications = [
    { name: 'Material', value: 'Medical-grade pure titanium' },
    { name: 'Absorption', value: 'Non-absorbable (permanent implant)' },
    { name: 'Design', value: 'Chevron shape with inner diamond/longitudinal grooves for anti-migration grip' },
    { name: 'Imaging', value: 'Radiopaque, non-ferromagnetic (MRI compatible)' },
    { name: 'Clip Codes & Sizes', value: 'TI 100 (Small - Blue), TI 200 (Medium - White), TI 300 (Medium-Large - Green), TI 400 (Large - Yellow)' },
    { name: 'Open Appliers', value: 'TO A100 (Small), TO A200 (Medium), TO A300 (Medium-Large), TO A400 (Large)' },
    { name: 'Laparoscopic Appliers', value: 'TL A200 (Medium), TL A300 (Medium-Large), TL A400 (Large), TL 4N1 (4-in-one)' },
    { name: 'Packaging', value: '6 clips per cartridge, sterile blister packaging' }
  ];
  tiloc.features = [
    'Medical-grade biocompatible titanium with zero tissue reactivity and superior vessel retention',
    'Heart-shaped chevron wire profile with longitudinal and transverse grooves preventing clip slippage',
    'Four distinct colour-coded cartridges matching specific open and laparoscopic applier jaws',
    'Radiopaque for clear postoperative X-ray and CT visualization without ferromagnetic MRI risk',
    'Compatible with dedicated laparoscopic appliers (330mm shaft) and angled open surgical appliers',
    'Ideal for cystic duct, renal vasculature, mesentery, and peripheral vessel occlusion'
  ];
  console.log('Updated Tiloc product:', tiloc.name, 'cat:', tiloc.category);
}

const hemostax = db.Product.find((p) => p.slug === 'hemostax');
if (hemostax) {
  hemostax.name = 'Hemostax® · Absorbable Hemostat (ORC)';
  hemostax.category = hemoCatId;
  hemostax.subcategory = null;
  hemostax.cardCategory = 'HEMOSTATS · Absorbable Surgical Hemostat';
  hemostax.detailCategory = 'HEMOSTATS · Oxidized Regenerated Cellulose (ORC)';
  hemostax.shortSpecification = 'Oxidized Regenerated Cellulose (ORC) · Absorption 7–14 Days · Rapid Clot Adjunct';
  hemostax.description =
    'Hemostax® Absorbable Hemostat ORC is a sterile, absorbable knitted fabric prepared by the controlled oxidation of regenerated cellulose. Intended for local control of capillary, venous, and small arterial bleeding from operative sites when conventional ligation or diathermy is impractical or ineffective.';
  hemostax.isActive = true;
  hemostax.images = [
    {
      url: '/images/products/dolphin-sutures/hemostax.png',
      publicId: 'dolphin-sutures-hemostax',
      isPrimary: true,
      alt: 'Hemostax® · Absorbable Hemostat (ORC)'
    },
    {
      url: '/images/products/dolphin-sutures/hemostax.webp',
      publicId: 'dolphin-sutures-hemostax-box',
      isPrimary: false,
      alt: 'Hemostax® Standard Box View'
    }
  ];
  hemostax.specifications = [
    { name: 'Material', value: 'Oxidized Regenerated Cellulose (ORC)' },
    { name: 'Structure', value: 'Knitted fabric, white with pale yellow cast' },
    { name: 'Absorption Time', value: 'Fully absorbed in vivo in 7 to 14 days' },
    { name: 'Hemostatic Action', value: 'Swells into gelatinous mass upon blood contact, accelerating natural fibrin clot formation' },
    { name: 'Antimicrobial Effect', value: 'Low pH provides inherent in vitro bactericidal activity against gram-positive and gram-negative pathogens' },
    { name: 'Sterilization', value: 'Gamma Radiation' },
    { name: 'Sizes Available', value: '1.25 cm x 5 cm, 5 cm x 7.5 cm, 5 cm x 35 cm, 10 cm x 20 cm' },
    { name: 'Storage', value: '10°C to 35°C, protected from moisture and direct heat' }
  ];
  hemostax.features = [
    'Rapid hemostasis achieved within 2 to 4 minutes of application at active bleeding sites',
    'Completely absorbable with practically zero foreign-body tissue reaction',
    'Knitted pliable structure allows precise cutting, wrapping, or packing without fraying',
    'Bactericidal barrier against a wide spectrum of pathogenic microorganisms in operative fields',
    'Supplied sterile in double-barrier peelable foil packaging for single operative use',
    'Essential adjunct in general, cardiovascular, thoracic, gynaecological, and neurosurgical procedures'
  ];
  console.log('Updated Hemostax product:', hemostax.name, 'cat:', hemostax.category);
}

const boneWax = db.Product.find((p) => p.slug === 'bone-wax');
if (boneWax) {
  boneWax.name = 'Waxocare® · Bone Wax';
  boneWax.category = hemoCatId;
  boneWax.subcategory = null;
  boneWax.cardCategory = 'HEMOSTATS · Mechanical Bone Hemostasis';
  boneWax.detailCategory = 'HEMOSTATS · Sterile Surgical Bone Tamponade';
  boneWax.shortSpecification = 'Refined Beeswax & Paraffin · 2.5g Sterile Stick · Immediate Mechanical Tamponade';
  boneWax.description =
    'Waxocare® Bone Wax is a sterile, non-absorbable surgical hemostatic material formulated from pharmaceutical-grade beeswax and paraffin with isopropyl palmitate. It acts as an immediate physical tamponade barrier, mechanically occluding open osseous vascular channels in cut bone to stop bone bleeding.';
  boneWax.isActive = true;
  boneWax.images = [
    {
      url: '/images/products/dolphin-sutures/bone-wax.webp',
      publicId: 'dolphin-sutures-bone-wax',
      isPrimary: true,
      alt: 'Waxocare® · Bone Wax'
    },
    {
      url: '/images/products/dolphin-sutures/bone-wax-strip.webp',
      publicId: 'dolphin-sutures-bone-wax-strip',
      isPrimary: false,
      alt: 'Waxocare® Sterile Bone Wax Stick'
    }
  ];
  boneWax.specifications = [
    { name: 'Composition', value: 'Refined Beeswax (USP), Paraffin Wax (USP), Isopropyl Palmitate' },
    { name: 'Absorption', value: 'Non-absorbable (permanent mechanical barrier)' },
    { name: 'Softening / Melting Point', value: 'Softens with body warmth; melting point 62°C to 64°C' },
    { name: 'Color & Odor', value: 'Natural opaque ivory/yellow with faint characteristic beeswax aroma' },
    { name: 'Tissue Reactivity', value: 'Grade-0 reactivity (none) in biological safety testing' },
    { name: 'Presentation', value: '2.5g sterile slab/stick individually sealed in double sterile packaging' },
    { name: 'Sterilization', value: 'Gamma Radiation (25 kGy)' }
  ];
  boneWax.features = [
    'Immediate mechanical control of osseous bleeding from cut bone edges',
    'Easily kneaded and warmed by surgical glove friction to achieve optimal workable plasticity',
    'Adheres tenaciously to cancellous and cortical bone margins without crumbling',
    'Inert non-absorbable composition providing long-lasting mechanical tamponade',
    'Indispensable in thoracic sternotomy, craniotomy, spinal fusion, and orthopaedic joint reconstruction',
    'Gamma sterilized individually foiled 2.5 gram sticks ready for aseptic delivery'
  ];
  console.log('Updated Bone Wax product:', boneWax.name, 'cat:', boneWax.category);
}

fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
console.log('Successfully written to sriyas_db.runtime.json!');
