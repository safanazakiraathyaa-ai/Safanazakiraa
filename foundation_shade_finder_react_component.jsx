import React, { useRef, useState, useEffect } from "react";

// Foundation Shade Finder
// Single-file React component using Tailwind CSS.
// Features:
// - Upload photo or use sample skin tone image
// - Click on image to sample RGB color
// - Convert sampled color to LAB and match nearest foundation shades
// - Show swatches, percent delta (CIEDE2000 approximation)
// - Live preview swatch on face (simple overlay)

// NOTE: This component expects Tailwind CSS to be available in the hosting app.
// It also uses small utility functions for color conversion bundled below.

const SAMPLE_SHADES = [
  { id: "F1", name: "Ivory 1", hex: "#f6e7d9" },
  { id: "F2", name: "Porcelain 2", hex: "#efd9c8" },
  { id: "F3", name: "Beige 3", hex: "#e7c8b2" },
  { id: "F4", name: "Sand 4", hex: "#d9ab8f" },
  { id: "F5", name: "Honey 5", hex: "#c78f6b" },
  { id: "F6", name: "Tan 6", hex: "#b3704f" },
  { id: "F7", name: "Caramel 7", hex: "#a45e46" },
  { id: "F8", name: "Chestnut 8", hex: "#7f3f2a" },
  { id: "F9", name: "Espresso 9", hex: "#563026" },
];

export default function FoundationShadeFinder() {
  const imgRef = useRef(null);
  const canvasRef = useRef(null);
  const [imageSrc, setImageSrc] = useState(null);
  const [sample, setSample] = useState(null); // {r,g,b,hex}
  const [matches, setMatches] = useState([]);
  const [overlayPos, setOverlayPos] = useState(null);

  useEffect(() => {
    if (sample) {
      const rgb = [sample.r, sample.g, sample.b];
      const labSample = rgb2lab(rgb);
      const scored = SAMPLE_SHADES.map((s) => {
        const sRgb = hexToRgb(s.hex);
        const sLab = rgb2lab([sRgb.r, sRgb.g, sRgb.b]);
        const delta = deltaE00(labSample, sLab);
        return { ...s, delta };
      });
      scored.sort((a, b) => a.delta - b.delta);
      setMatches(scored);
    } else {
      setMatches([]);
    }
  }, [sample]);

  function handleImage(e) {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImageSrc(url);
    setSample(null);
    setOverlayPos(null);
  }

  function handleClickOnImage(e) {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;
    const rect = img.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);

    // draw image to temp canvas scaled to displayed size
    canvas.width = rect.width;
    canvas.height = rect.height;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const px = ctx.getImageData(x, y, 1, 1).data;
    const [r, g, b, a] = px;
    const hex = rgbToHex(r, g, b);
    setSample({ r, g, b, a, hex });
    setOverlayPos({ x, y });
  }

  function handleUseAverage() {
    // take average of central area
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;
    const rect = img.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const w = Math.round(canvas.width * 0.1);
    const h = Math.round(canvas.height * 0.1);
    const sx = Math.round(canvas.width * 0.45 - w / 2);
    const sy = Math.round(canvas.height * 0.45 - h / 2);
    const data = ctx.getImageData(sx, sy, w, h).data;
    let r = 0,
      g = 0,
      b = 0,
      count = 0;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count++;
    }
    r = Math.round(r / count);
    g = Math.round(g / count);
    b = Math.round(b / count);
    setSample({ r, g, b, hex: rgbToHex(r, g, b) });
    setOverlayPos({ x: canvas.width / 2, y: canvas.height / 2 });
  }

  return (
    <div className="max-w-4xl mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-3">Foundation Shade Finder</h1>
      <p className="mb-4 text-sm text-gray-600">Upload foto, klik area kulit untuk sampling, atau gunakan rata-rata area tengah.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-lg p-3 shadow-md">
          <div className="flex gap-2 mb-3">
            <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 bg-slate-100 rounded">
              <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
              Upload Foto
            </label>
            <button onClick={handleUseAverage} className="px-3 py-2 bg-slate-100 rounded">Gunakan Rata-rata</button>
            <button onClick={() => { setImageSrc(null); setSample(null); setMatches([]); setOverlayPos(null); }} className="px-3 py-2 bg-rose-100 rounded">Reset</button>
          </div>

          <div className="border rounded overflow-hidden relative" style={{ minHeight: 280 }}>
            {imageSrc ? (
              <img
                ref={imgRef}
                src={imageSrc}
                alt="uploaded"
                onClick={handleClickOnImage}
                style={{ width: "100%", height: "auto", display: "block", cursor: "crosshair" }}
              />
            ) : (
              <div className="flex items-center justify-center p-8 text-sm text-gray-500">Belum ada foto. Unggah foto untuk memulai.</div>
            )}

            {/* overlay preview */}
            {overlayPos && (
              <div style={{ position: "absolute", left: overlayPos.x - 24, top: overlayPos.y - 24 }}>
                <div className="w-12 h-12 rounded-full border-2 border-white shadow-lg" style={{ background: sample?.hex }} />
              </div>
            )}

          </div>

          <canvas ref={canvasRef} className="hidden" />

        </div>

        <div className="bg-white rounded-lg p-3 shadow-md">
          <h2 className="font-medium mb-2">Hasil Sampling</h2>
          {!sample && <div className="text-sm text-gray-500">Belum ada warna sampel.</div>}

          {sample && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded" style={{ background: sample.hex }} />
                <div>
                  <div className="font-semibold">{sample.hex}</div>
                  <div className="text-sm text-gray-600">RGB: {sample.r}, {sample.g}, {sample.b}</div>
                </div>
              </div>

              <div>
                <div className="font-medium mb-2">Rekomendasi Foundation</div>
                <div className="grid grid-cols-2 gap-2">
                  {matches.slice(0, 6).map((m) => (
                    <div key={m.id} className="flex items-center gap-3 p-2 border rounded">
                      <div className="w-12 h-12 rounded" style={{ background: m.hex }} />
                      <div className="flex-1 text-sm">
                        <div className="font-semibold">{m.name}</div>
                        <div className="text-xs text-gray-500">Delta ≈ {m.delta.toFixed(1)}</div>
                      </div>
                      <div className="text-xs text-gray-500">{m.id}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-medium mb-2">Semua Shade (diurutkan)</div>
                <div className="space-y-2 max-h-48 overflow-auto">
                  {matches.map((m) => (
                    <div key={m.id} className="flex items-center justify-between p-2 border rounded">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded" style={{ background: m.hex }} />
                        <div>
                          <div className="text-sm">{m.name}</div>
                          <div className="text-xs text-gray-500">{m.hex}</div>
                        </div>
                      </div>
                      <div className="text-sm text-gray-600">Δ {m.delta.toFixed(2)}</div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

        </div>
      </div>

      <div className="mt-6 text-sm text-gray-500">Catatan: Ini adalah alat bantu visual. Untuk hasil terbaik, gunakan foto dengan pencahayaan alami tanpa filter. Metode pencocokan menggunakan perhitungan warna (CIEDE2000) untuk menemukan warna terdekat dari dataset sample. Anda dapat mengganti dataset dengan koleksi shade merek Anda sendiri.</div>
    </div>
  );
}

// ----------------- Utilities -----------------

function hexToRgb(hex) {
  const parsed = hex.replace('#', '');
  const bigint = parseInt(parsed, 16);
  if (parsed.length === 6) {
    return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
  }
  // fallback
  return { r: 0, g: 0, b: 0 };
}

function rgbToHex(r, g, b) {
  return (
    "#" + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')
  );
}

function rgb2xyz(rgb) {
  // rgb: [r,g,b] 0..255
  let [r, g, b] = rgb.map((v) => v / 255);
  r = r > 0.04045 ? Math.pow((r + 0.055) / 1.055, 2.4) : r / 12.92;
  g = g > 0.04045 ? Math.pow((g + 0.055) / 1.055, 2.4) : g / 12.92;
  b = b > 0.04045 ? Math.pow((b + 0.055) / 1.055, 2.4) : b / 12.92;
  // sRGB D65
  const x = r * 0.4124564 + g * 0.3575761 + b * 0.1804375;
  const y = r * 0.2126729 + g * 0.7151522 + b * 0.0721750;
  const z = r * 0.0193339 + g * 0.1191920 + b * 0.9503041;
  return [x * 100, y * 100, z * 100];
}

function xyz2lab(xyz) {
  const refX = 95.047;
  const refY = 100.0;
  const refZ = 108.883;
  let [x, y, z] = xyz;
  x = x / refX;
  y = y / refY;
  z = z / refZ;
  x = x > 0.008856 ? Math.pow(x, 1 / 3) : (7.787 * x) + 16 / 116;
  y = y > 0.008856 ? Math.pow(y, 1 / 3) : (7.787 * y) + 16 / 116;
  z = z > 0.008856 ? Math.pow(z, 1 / 3) : (7.787 * z) + 16 / 116;
  const L = (116 * y) - 16;
  const a = 500 * (x - y);
  const b = 200 * (y - z);
  return [L, a, b];
}

function rgb2lab(rgb) {
  const xyz = rgb2xyz(rgb);
  return xyz2lab(xyz);
}

// CIEDE2000 implementation (approximation)
function deg2rad(deg) { return (deg * Math.PI) / 180; }
function rad2deg(rad) { return (rad * 180) / Math.PI; }

function deltaE00(lab1, lab2) {
  // lab: [L, a, b]
  // Implementation adapted for readability, not micro-optimized.
  const [L1, a1, b1] = lab1;
  const [L2, a2, b2] = lab2;
  const avgLp = (L1 + L2) / 2.0;
  const C1 = Math.sqrt(a1 * a1 + b1 * b1);
  const C2 = Math.sqrt(a2 * a2 + b2 * b2);
  const avgC = (C1 + C2) / 2.0;
  const G = 0.5 * (1 - Math.sqrt(Math.pow(avgC, 7) / (Math.pow(avgC, 7) + Math.pow(25, 7))));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.sqrt(a1p * a1p + b1 * b1);
  const C2p = Math.sqrt(a2p * a2p + b2 * b2);
  const avgCp = (C1p + C2p) / 2.0;
  const h1p = Math.atan2(b1, a1p) >= 0 ? Math.atan2(b1, a1p) : Math.atan2(b1, a1p) + 2 * Math.PI;
  const h2p = Math.atan2(b2, a2p) >= 0 ? Math.atan2(b2, a2p) : Math.atan2(b2, a2p) + 2 * Math.PI;
  let avgHp = Math.abs(h1p - h2p) > Math.PI ? (h1p + h2p + 2 * Math.PI) / 2.0 : (h1p + h2p) / 2.0;
  const T = 1 - 0.17 * Math.cos(avgHp - deg2rad(30)) + 0.24 * Math.cos(2 * avgHp) + 0.32 * Math.cos(3 * avgHp + deg2rad(6)) - 0.20 * Math.cos(4 * avgHp - deg2rad(63));
  let deltahp = h2p - h1p;
  if (Math.abs(deltahp) > Math.PI) {
    if (h2p <= h1p) deltahp += 2 * Math.PI; else deltahp -= 2 * Math.PI;
  }
  const deltaLp = L2 - L1;
  const deltaCp = C2p - C1p;
  const deltaHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(deltahp / 2.0);
  const SL = 1 + ((0.015 * Math.pow(avgLp - 50, 2)) / Math.sqrt(20 + Math.pow(avgLp - 50, 2)));
  const SC = 1 + 0.045 * avgCp;
  const SH = 1 + 0.015 * avgCp * T;
  const deltaRo = 30 * Math.exp(-((rad2deg(avgHp) - 275) / 25) * ((rad2deg(avgHp) - 275) / 25));
  const RC = 2 * Math.sqrt(Math.pow(avgCp, 7) / (Math.pow(avgCp, 7) + Math.pow(25, 7)));
  const RT = -Math.sin(deg2rad(2 * deltaRo)) * RC;
  const kL = 1, kC = 1, kH = 1;
  const dE = Math.sqrt(
    Math.pow(deltaLp / (kL * SL), 2) +
    Math.pow(deltaCp / (kC * SC), 2) +
    Math.pow(deltaHp / (kH * SH), 2) +
    RT * (deltaCp / (kC * SC)) * (deltaHp / (kH * SH))
  );
  return dE;
}
