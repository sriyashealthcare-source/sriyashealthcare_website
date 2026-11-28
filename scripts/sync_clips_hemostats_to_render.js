const https = require('https');

const RENDER_BASE = 'https://sriyashealthcare-website.onrender.com/api';

function requestApi(endpoint, method = 'GET', data = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(RENDER_BASE + endpoint);
    const bodyStr = data ? JSON.stringify(data) : null;
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };
    if (bodyStr) headers['Content-Length'] = Buffer.byteLength(bodyStr);
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const req = https.request(url, { method, headers, timeout: 35000 }, (res) => {
      let resData = '';
      res.on('data', chunk => resData += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(resData);
          resolve({ status: res.statusCode, data: json });
        } catch (e) {
          resolve({ status: res.statusCode, raw: resData });
        }
      });
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Timeout ' + endpoint));
    });

    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

async function main() {
  console.log('=== SYNCING DOLPHIN CLIPS & DOLPHIN HEMOSTATS TO RENDER ===\n');

  // 1. Authenticate
  console.log('1. Authenticating as admin...');
  const loginRes = await requestApi('/auth/login', 'POST', {
    email: 'admin@sriyashealthcare.com',
    password: 'Sriyas@2026'
  });
  if (loginRes.status !== 200 || !loginRes.data?.token) {
    throw new Error('Login failed: ' + JSON.stringify(loginRes));
  }
  const token = loginRes.data.token;
  console.log('   ✓ Logged in successfully.');

  // 2. Update Dolphin Clips Category
  const CLIPS_CAT_ID = '6b071deeff5454ef1b769243';
  console.log(`\n2. Updating category [Dolphin Clips] (${CLIPS_CAT_ID})...`);
  const clipsCatUpdate = await requestApi(`/admin/categories/${CLIPS_CAT_ID}`, 'PUT', {
    name: 'Dolphin Clips',
    slug: 'dolphin-clips',
    heroTitle: 'Dolphin Clips · Polymer & Titanium Vessel Ligation',
    description: 'High-performance polymer and titanium ligation clips and precision appliers for open and laparoscopic vessel occlusion.',
    hasSubcategories: false,
    has_subcategories: false,
    parentCategory: null,
    parent_category_id: null,
    displayOrder: 4,
    isActive: true
  }, token);
  console.log('   ✓ Dolphin Clips category update status:', clipsCatUpdate.status);

  // 3. Update Dolphin Hemostats Category
  const HEMO_CAT_ID = '6b071df0ff5454ef1b76924d';
  console.log(`\n3. Updating category [Dolphin Hemostats] (${HEMO_CAT_ID})...`);
  const hemoCatUpdate = await requestApi(`/admin/categories/${HEMO_CAT_ID}`, 'PUT', {
    name: 'Dolphin Hemostats',
    slug: 'dolphin-hemostats',
    heroTitle: 'Dolphin Hemostats · Absorbable Hemostats & Bone Wax',
    description: 'Advanced oxidized regenerated cellulose absorbable hemostats and sterile bone wax for rapid operative bleeding control.',
    hasSubcategories: false,
    has_subcategories: false,
    parentCategory: null,
    parent_category_id: null,
    displayOrder: 5,
    isActive: true
  }, token);
  console.log('   ✓ Dolphin Hemostats category update status:', hemoCatUpdate.status);

  // 4. Update Polyloc®
  const POLYLOC_ID = '6b071e3aff5454ef1b769379';
  console.log(`\n4. Updating Polyloc® (${POLYLOC_ID})...`);
  const polylocUpdate = await requestApi(`/admin/products/${POLYLOC_ID}`, 'PUT', {
    name: 'Polyloc® · Polymer Ligation Clips',
    category: CLIPS_CAT_ID,
    subcategory: null,
    subcategoryId: null,
    cardCategory: 'Dolphin Clips',
    detailCategory: 'Futura Medtech · Dolphin Clips',
    shortSpecification: 'Preloaded Single-Use Applier · Non-Absorbable Polymer · Visual Indicator',
    description: 'POLYLOC Ligation Clips (Preloaded) are sterile, single-use surgical ligation clips engineered for precise vessel and tubular structure occlusion in general and laparoscopic procedures. Delivered through an integrated, controlled applier assembly featuring a visual clip indicator, jaws for clip placement, and manual handles for actuation.',
    isActive: true,
    displayOrder: 1,
    images: [
      {
        url: 'https://sriyashealthcare-website.sriyashealthcare.workers.dev/images/products/dolphin-sutures/polymer-clips.png',
        publicId: 'dolphin-sutures-polymer-clips',
        isPrimary: true,
        alt: 'Polyloc® · Polymer Ligation Clips'
      },
      {
        url: 'https://sriyashealthcare-website.sriyashealthcare.workers.dev/images/products/dolphin-sutures/polymer-clips.webp',
        publicId: 'dolphin-sutures-polymer-clips-applier',
        isPrimary: false,
        alt: 'Polyloc® Polymer Clip Applier View'
      }
    ],
    specifications: [
      { name: 'Material', value: 'Medical-grade non-absorbable polymer' },
      { name: 'Delivery Mechanism', value: 'Integrated sterile single-use preloaded applier with sequential clip advancement' },
      { name: 'Visual Indicator', value: 'Integrated clip indicator for tracking deployment and remaining count' },
      { name: 'Vessel Size Range', value: 'Medium, Medium-Large, Large vessel and duct occlusion' },
      { name: 'Sterilization', value: 'Ethylene Oxide (EO) / Gamma Radiation' },
      { name: 'Indications', value: 'Vessel and tubular structure occlusion in general and laparoscopic surgery' },
      { name: 'Packaging', value: 'Sterile, single-use preloaded applier per pouch' }
    ],
    features: [
      'Preloaded sterile system removing separate clip loading requirements in the OR',
      'Controlled sequential delivery for repeatable, secure clip placement',
      'Non-absorbable polymer providing durable mechanical occlusion of vessels and tubular structures',
      'Integrated applier assembly with jaws, guidance shaft, and ergonomic actuation handles',
      'Visual clip indicator providing real-time feedback on clip advancement and empty status',
      'Suitable for open surgical procedures and minimally invasive laparoscopic surgery'
    ]
  }, token);
  console.log('   ✓ Polyloc update status:', polylocUpdate.status);

  // 5. Update Tiloc®
  const TILOC_ID = '6b071e57ff5454ef1b769409';
  console.log(`\n5. Updating Tiloc® (${TILOC_ID})...`);
  const tilocUpdate = await requestApi(`/admin/products/${TILOC_ID}`, 'PUT', {
    name: 'Tiloc® · Titanium Ligation Clips',
    category: CLIPS_CAT_ID,
    subcategory: null,
    subcategoryId: null,
    cardCategory: 'Dolphin Clips',
    detailCategory: 'Futura Medtech · Dolphin Clips',
    shortSpecification: 'Medical-Grade Pure Titanium · 4 Colour-Coded Sizes · Open & Laparoscopic Appliers',
    description: 'TILOC Titanium Ligation Clips are medical-grade, non-absorbable, radiopaque titanium clips designed for secure ligation of vessels and tubular structures across general, laparoscopic, urological, gynaecological, and orthopaedic surgery. Supplied in four colour-coded sizes with matching open and laparoscopic clip appliers.',
    isActive: true,
    displayOrder: 2,
    images: [
      {
        url: 'https://sriyashealthcare-website.sriyashealthcare.workers.dev/images/products/dolphin-sutures/titanium-clips.png',
        publicId: 'dolphin-sutures-titanium-clips',
        isPrimary: true,
        alt: 'Tiloc® · Titanium Ligation Clips'
      },
      {
        url: 'https://sriyashealthcare-website.sriyashealthcare.workers.dev/images/products/dolphin-sutures/titanium-clips.webp',
        publicId: 'dolphin-sutures-titanium-clips-medium-large',
        isPrimary: false,
        alt: 'Tiloc® Titanium Ligation Clips Medium-Large'
      },
      {
        url: 'https://sriyashealthcare-website.sriyashealthcare.workers.dev/images/products/dolphin-sutures/titanium-clips-appliers.webp',
        publicId: 'dolphin-sutures-titanium-clips-appliers',
        isPrimary: false,
        alt: 'Tiloc® Titanium Ligation Clips Appliers'
      }
    ],
    specifications: [
      { name: 'Material', value: 'Medical-grade pure titanium' },
      { name: 'Absorption', value: 'Non-absorbable (permanent implant)' },
      { name: 'Design', value: 'Chevron shape with inner diamond/longitudinal grooves for anti-migration grip' },
      { name: 'Imaging', value: 'Radiopaque, non-ferromagnetic (MRI compatible)' },
      { name: 'Clip Codes & Sizes', value: 'TI 100 (Small - Blue), TI 200 (Medium - White), TI 300 (Medium-Large - Green), TI 400 (Large - Yellow)' },
      { name: 'Open Appliers', value: 'TO A100 (Small), TO A200 (Medium), TO A300 (Medium-Large), TO A400 (Large)' },
      { name: 'Laparoscopic Appliers', value: 'TL A200 (Medium), TL A300 (Medium-Large), TL A400 (Large), TL 4N1 (4-in-one)' },
      { name: 'Packaging', value: '6 clips per cartridge, sterile blister packaging' }
    ],
    features: [
      'Medical-grade biocompatible titanium with zero tissue reactivity and superior vessel retention',
      'Heart-shaped chevron wire profile with longitudinal and transverse grooves preventing clip slippage',
      'Four distinct colour-coded cartridges matching specific open and laparoscopic applier jaws',
      'Radiopaque for clear postoperative X-ray and CT visualization without ferromagnetic MRI risk',
      'Compatible with dedicated laparoscopic appliers (330mm shaft) and angled open surgical appliers',
      'Ideal for cystic duct, renal vasculature, mesentery, and peripheral vessel occlusion'
    ]
  }, token);
  console.log('   ✓ Tiloc update status:', tilocUpdate.status);

  // 6. Update Hemostax®
  const HEMOSTAX_ID = '6b071e07ff5454ef1b7692bc';
  console.log(`\n6. Updating Hemostax® (${HEMOSTAX_ID})...`);
  const hemostaxUpdate = await requestApi(`/admin/products/${HEMOSTAX_ID}`, 'PUT', {
    name: 'Hemostax® · Absorbable Hemostat (ORC)',
    category: HEMO_CAT_ID,
    subcategory: null,
    subcategoryId: null,
    cardCategory: 'Dolphin Hemostats',
    detailCategory: 'Futura Medtech · Dolphin Hemostats',
    shortSpecification: 'Oxidized Regenerated Cellulose (ORC) · Absorption 7–14 Days · Rapid Clot Adjunct',
    description: 'Hemostax® Absorbable Hemostat ORC is a sterile, absorbable knitted fabric prepared by the controlled oxidation of regenerated cellulose. Intended for local control of capillary, venous, and small arterial bleeding from operative sites when conventional ligation or diathermy is impractical or ineffective.',
    isActive: true,
    displayOrder: 1,
    images: [
      {
        url: 'https://sriyashealthcare-website.sriyashealthcare.workers.dev/images/products/dolphin-sutures/hemostax.png',
        publicId: 'dolphin-sutures-hemostax',
        isPrimary: true,
        alt: 'Hemostax® · Absorbable Hemostat (ORC)'
      },
      {
        url: 'https://sriyashealthcare-website.sriyashealthcare.workers.dev/images/products/dolphin-sutures/hemostax.webp',
        publicId: 'dolphin-sutures-hemostax-box',
        isPrimary: false,
        alt: 'Hemostax® Standard Box View'
      }
    ],
    specifications: [
      { name: 'Material', value: 'Oxidized Regenerated Cellulose (ORC)' },
      { name: 'Structure', value: 'Knitted fabric, white with pale yellow cast' },
      { name: 'Absorption Time', value: 'Fully absorbed in vivo in 7 to 14 days' },
      { name: 'Hemostatic Action', value: 'Swells into gelatinous mass upon blood contact, accelerating natural fibrin clot formation' },
      { name: 'Antimicrobial Effect', value: 'Low pH provides inherent in vitro bactericidal activity against gram-positive and gram-negative pathogens' },
      { name: 'Sterilization', value: 'Gamma Radiation' },
      { name: 'Sizes Available', value: '1.25 cm x 5 cm, 5 cm x 7.5 cm, 5 cm x 35 cm, 10 cm x 20 cm' },
      { name: 'Storage', value: '10°C to 35°C, protected from moisture and direct heat' }
    ],
    features: [
      'Rapid hemostasis achieved within 2 to 4 minutes of application at active bleeding sites',
      'Completely absorbable with practically zero foreign-body tissue reaction',
      'Knitted pliable structure allows precise cutting, wrapping, or packing without fraying',
      'Bactericidal barrier against a wide spectrum of pathogenic microorganisms in operative fields',
      'Supplied sterile in double-barrier peelable foil packaging for single operative use',
      'Essential adjunct in general, cardiovascular, thoracic, gynaecological, and neurosurgical procedures'
    ]
  }, token);
  console.log('   ✓ Hemostax update status:', hemostaxUpdate.status);

  // 7. Update Waxocare®
  const WAXOCARE_ID = '6b071df8ff5454ef1b769274';
  console.log(`\n7. Updating Waxocare® (${WAXOCARE_ID})...`);
  const waxocareUpdate = await requestApi(`/admin/products/${WAXOCARE_ID}`, 'PUT', {
    name: 'Waxocare® · Bone Wax',
    category: HEMO_CAT_ID,
    subcategory: null,
    subcategoryId: null,
    cardCategory: 'Dolphin Hemostats',
    detailCategory: 'Futura Medtech · Dolphin Hemostats',
    shortSpecification: 'Refined Beeswax & Paraffin · 2.5g Sterile Stick · Immediate Mechanical Tamponade',
    description: 'Waxocare® Bone Wax is a sterile, non-absorbable surgical hemostatic material formulated from pharmaceutical-grade beeswax and paraffin with isopropyl palmitate. It acts as an immediate physical tamponade barrier, mechanically occluding open osseous vascular channels in cut bone to stop bone bleeding.',
    isActive: true,
    displayOrder: 2,
    images: [
      {
        url: 'https://sriyashealthcare-website.sriyashealthcare.workers.dev/images/products/dolphin-sutures/bone-wax.webp',
        publicId: 'dolphin-sutures-bone-wax',
        isPrimary: true,
        alt: 'Waxocare® · Bone Wax'
      },
      {
        url: 'https://sriyashealthcare-website.sriyashealthcare.workers.dev/images/products/dolphin-sutures/bone-wax-strip.webp',
        publicId: 'dolphin-sutures-bone-wax-strip',
        isPrimary: false,
        alt: 'Waxocare® Sterile Bone Wax Stick'
      }
    ],
    specifications: [
      { name: 'Composition', value: 'Refined Beeswax (USP), Paraffin Wax (USP), Isopropyl Palmitate' },
      { name: 'Absorption', value: 'Non-absorbable (permanent mechanical barrier)' },
      { name: 'Softening / Melting Point', value: 'Softens with body warmth; melting point 62°C to 64°C' },
      { name: 'Color & Odor', value: 'Natural opaque ivory/yellow with faint characteristic beeswax aroma' },
      { name: 'Tissue Reactivity', value: 'Grade-0 reactivity (none) in biological safety testing' },
      { name: 'Presentation', value: '2.5g sterile slab/stick individually sealed in double sterile packaging' },
      { name: 'Sterilization', value: 'Gamma Radiation (25 kGy)' }
    ],
    features: [
      'Immediate mechanical control of osseous bleeding from cut bone edges',
      'Easily kneaded and warmed by surgical glove friction to achieve optimal workable plasticity',
      'Adheres tenaciously to cancellous and cortical bone margins without crumbling',
      'Inert non-absorbable composition providing long-lasting mechanical tamponade',
      'Indispensable in thoracic sternotomy, craniotomy, spinal fusion, and orthopaedic joint reconstruction',
      'Gamma sterilized individually foiled 2.5 gram sticks ready for aseptic delivery'
    ]
  }, token);
  console.log('   ✓ Waxocare update status:', waxocareUpdate.status);

  console.log('\n=== RENDER SYNC COMPLETE ===');
}

main().catch(console.error);
