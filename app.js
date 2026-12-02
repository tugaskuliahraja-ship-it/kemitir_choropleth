// =========================================================================
// 1. NAVIGASI TAB (OVERVIEW & PETA)
// =========================================================================
const tabButtons = document.querySelectorAll('.tab-btn');
const views = document.querySelectorAll('.view-section');
const mapNavTools = document.getElementById('map-nav-tools');

function switchTab(targetId) {
  tabButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.target === targetId));
  views.forEach(view => view.classList.toggle('hidden', view.id !== targetId));

  const isMap = targetId === 'map-view';
  mapNavTools.classList.toggle('hidden', !isMap);

  if (isMap) {
    setTimeout(() => map.invalidateSize(), 100);
  }
}

tabButtons.forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.target)));
document.getElementById('btn-to-map').addEventListener('click', () => switchTab('map-view'));

// =========================================================================
// 2. KONTROL DROPDOWN DI BANNER (LAYER & LEGENDA)
// =========================================================================
const btnLayer = document.getElementById('btn-layer-menu');
const popoverLayer = document.getElementById('popover-layer');
const btnLegend = document.getElementById('btn-legend-menu');
const popoverLegend = document.getElementById('popover-legend');

btnLayer.addEventListener('click', e => {
  e.stopPropagation();
  popoverLegend.classList.add('hidden');
  btnLegend.classList.remove('active');
  popoverLayer.classList.toggle('hidden');
  btnLayer.classList.toggle('active');
});

btnLegend.addEventListener('click', e => {
  e.stopPropagation();
  popoverLayer.classList.add('hidden');
  btnLayer.classList.remove('active');
  popoverLegend.classList.toggle('hidden');
  btnLegend.classList.toggle('active');
});

document.addEventListener('click', e => {
  if (!popoverLayer.contains(e.target) && !popoverLegend.contains(e.target)) {
    popoverLayer.classList.add('hidden');
    popoverLegend.classList.add('hidden');
    btnLayer.classList.remove('active');
    btnLegend.classList.remove('active');
  }
});

// =========================================================================
// 3. INISIALISASI PETA & BASEMAP ESRI SATELLITE SAJA
// =========================================================================
const map = L.map('map').setView([-7.21, 110.28], 15);

L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
  attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics'
}).addTo(map);

// =========================================================================
// 4. PEWARNAAN BERDASARKAN KOLOM "Kelas ISE RT" (PALET YlGnBu)
// =========================================================================
function getColorByKelas(kelas) {
  const k = String(kelas || '').trim().toLowerCase();
  if (k === 'sangat tinggi') return '#253494';
  if (k === 'tinggi') return '#2c7fb8';
  if (k === 'sedang') return '#41b6c4';
  if (k === 'rendah') return '#a1dab4';
  if (k === 'sangat rendah') return '#ffffcc';
  return '#cccccc';
}

function formatRT(kodeRT) {
  const raw = String(kodeRT || '');
  const match = raw.match(/RT\s*0*(\d+)/i);
  if (match) {
    return `RT ${match[1].padStart(2, '0')}`;
  }
  return raw || '-';
}

function formatRW(kodeRW) {
  const raw = String(kodeRW || '');
  const match = raw.match(/RW\s*0*(\d+)/i);
  if (match) {
    return `RW ${match[1].padStart(2, '0')}`;
  }
  return raw || '-';
}

// =========================================================================
// 5. LOAD LAYER CHOROPLETH RT + LABEL PERMANEN (MISAL: RT 01 RW 01)
// =========================================================================
let rtLayer;
let sampelLayer;

fetch('data/Cloropleth_RT.geojson')
  .then(res => res.json())
  .then(data => {
    rtLayer = L.geoJSON(data, {
      style: feature => {
        const kelas = feature.properties['Kelas ISE RT'];
        return {
          fillColor: getColorByKelas(kelas),
          weight: 2,
          opacity: 1,
          color: '#ffffff',
          fillOpacity: 0.72
        };
      },
      onEachFeature: (feature, layer) => {
        const p = feature.properties;
        const rtText = formatRT(p['KODE RT']);
        const rwText = formatRW(p['KODE RW']);
        const jumlahKK = p['JUMLAH_KK'] ?? '-';
        const kelasText = p['Kelas ISE RT'] ?? '-';
        const warnaKelas = getColorByKelas(kelasText);

        // Label permanen di tengah tiap poligon RT
        layer.bindTooltip(`${rtText} ${rwText}`, {
          permanent: true,
          direction: 'center',
          className: 'rt-permanent-label'
        });

        const popupHTML = `
          <div class="kemitir-popup">
            <div class="kp-header">
              <div class="kp-badge-dot" style="background:${warnaKelas};"></div>
              <div>
                <div class="kp-title">Desa Kemitir</div>
                <div class="kp-subtitle">Kec. Sumowono, Semarang</div>
              </div>
            </div>
            <div class="kp-grid">
              <div class="kp-box">
                <span class="kp-label">RT</span>
                <span class="kp-value">${rtText}</span>
              </div>
              <div class="kp-box">
                <span class="kp-label">RW</span>
                <span class="kp-value">${rwText}</span>
              </div>
              <div class="kp-box">
                <span class="kp-label">Jumlah KK</span>
                <span class="kp-value">${jumlahKK} KK</span>
              </div>
              <div class="kp-box">
                <span class="kp-label">Kelas</span>
                <span class="kp-value">${kelasText}</span>
              </div>
            </div>
          </div>
        `;

        layer.bindPopup(popupHTML, {
          className: 'custom-leaflet-popup',
          maxWidth: 300
        });

        layer.on({
          mouseover: e => e.target.setStyle({ weight: 3.5, color: '#fde047', fillOpacity: 0.86 }),
          mouseout: e => rtLayer.resetStyle(e.target)
        });
      }
    }).addTo(map);

    map.fitBounds(rtLayer.getBounds());
  })
  .catch(err => console.error('Gagal memuat data/Cloropleth_RT.geojson:', err));

// =========================================================================
// 6. LOAD LAYER TITIK SAMPEL DENGAN SIMBOL RUMAH (NONAKTIF DEFAULT)
// =========================================================================
const houseDivIcon = L.divIcon({
  className: 'house-marker-icon',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  popupAnchor: [0, -10],
  html: `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="#ef4444" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round">
      <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5z"/>
    </svg>
  `
});

fetch('data/Titik_Sample.geojson')
  .then(res => res.json())
  .then(data => {
    sampelLayer = L.geoJSON(data, {
      pointToLayer: (feature, latlng) => {
        return L.marker(latlng, { icon: houseDivIcon });
      },
      onEachFeature: (feature, layer) => {
        const p = feature.properties;
        const idRumah = p['ID_RUMAH'] ?? '-';
        const rtText = formatRT(p['KODE RT'] || p['RT']);
        const rwText = formatRW(p['KODE RW'] || p['RW']);

        const popupSampel = `
          <div class="kemitir-popup">
            <div class="kp-header">
              <div class="kp-badge-dot" style="background:#ef4444;"></div>
              <div>
                <div class="kp-title">Desa Kemitir</div>
                <div class="kp-subtitle">Kec. Sumowono, Semarang</div>
              </div>
            </div>
            <div class="kp-grid">
              <div class="kp-box">
                <span class="kp-label">ID Sampel</span>
                <span class="kp-value">${idRumah}</span>
              </div>
              <div class="kp-box">
                <span class="kp-label">Wilayah</span>
                <span class="kp-value">${rtText} / ${rwText}</span>
              </div>
            </div>
          </div>
        `;

        layer.bindPopup(popupSampel, {
          className: 'custom-leaflet-popup',
          maxWidth: 300
        });
      }
    });
  })
  .catch(err => console.error('Gagal memuat data/Titik_Sample.geojson:', err));

// =========================================================================
// 7. TOGGLE LAYER ON/OFF & PENCARIAN RT (EKSEKUSI SAAT ENTER)
// =========================================================================
document.getElementById('toggle-rt').addEventListener('change', function () {
  if (!rtLayer) return;
  this.checked ? map.addLayer(rtLayer) : map.removeLayer(rtLayer);
});

document.getElementById('toggle-sampel').addEventListener('change', function () {
  if (!sampelLayer) return;
  this.checked ? map.addLayer(sampelLayer) : map.removeLayer(sampelLayer);
});

const searchInput = document.getElementById('search-input');

// Reset sorotan dan popup hanya jika teks pencarian dihapus seluruhnya
searchInput.addEventListener('input', function () {
  if (!this.value.trim() && rtLayer) {
    rtLayer.eachLayer(layer => rtLayer.resetStyle(layer));
    map.closePopup();
  }
});

// Jalankan zoom, sorot batas, dan buka popup HANYA setelah tombol Enter ditekan
searchInput.addEventListener('keydown', function (e) {
  if (e.key !== 'Enter') return;
  e.preventDefault();

  const q = this.value.trim().toLowerCase();
  if (!rtLayer || !q) return;

  rtLayer.eachLayer(layer => rtLayer.resetStyle(layer));

  let matchedLayer = null;
  rtLayer.eachLayer(layer => {
    const rtText = formatRT(layer.feature.properties['KODE RT']).toLowerCase(); // misal: "rt 01"
    const rwText = formatRW(layer.feature.properties['KODE RW']).toLowerCase(); // misal: "rw 02"
    const fullLabel = `${rtText} ${rwText}`;                                    // misal: "rt 01 rw 02"
    const kodeRaw = String(layer.feature.properties['KODE RT'] || '').toLowerCase();

    if (fullLabel.includes(q) || kodeRaw.includes(q)) {
      layer.setStyle({ weight: 4, color: '#fde047', fillOpacity: 0.88 });
      if (!matchedLayer) matchedLayer = layer;
    }
  });

  if (matchedLayer) {
    map.fitBounds(matchedLayer.getBounds(), { padding: [90, 90], maxZoom: 17 });
    matchedLayer.openPopup();
  }
});