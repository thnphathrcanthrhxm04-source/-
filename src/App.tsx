/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  Eye,
  EyeOff,
  MapPin,
  Moon,
  RotateCw,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import {
  CAMPUS_LANDMARKS,
  CAMERA_PRESETS,
  CampusCategory,
  TimeOfDay,
} from './data/campusData';
import { CampusSceneManager } from './three/CampusSceneManager';
import { downloadStandaloneHtml } from './utils/exportSingleHtml';

const CATEGORY_OPTIONS: Array<{ id: 'all' | CampusCategory; label: string }> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'academic', label: 'อาคารเรียน' },
  { id: 'sport', label: 'ลานกีฬา' },
  { id: 'facility', label: 'สวนและสวัสดิการ' },
  { id: 'entrance', label: 'ประตูและป้าย' },
];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneManagerRef = useRef<CampusSceneManager | null>(null);
  const labelElementsRef = useRef<Map<string, HTMLElement>>(new Map());

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<string>('overview');
  const [activeCategory, setActiveCategory] = useState<'all' | CampusCategory>('all');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('day');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const selectedLandmark = useMemo(
    () => CAMPUS_LANDMARKS.find((lm) => lm.id === selectedId) ?? null,
    [selectedId]
  );

  const filteredLandmarks = useMemo(() => {
    if (activeCategory === 'all') return CAMPUS_LANDMARKS;
    return CAMPUS_LANDMARKS.filter((lm) => lm.category === activeCategory);
  }, [activeCategory]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const manager = new CampusSceneManager(
      mount,
      {
        onSelectLandmark: (id) => setSelectedId(id),
        onHoverLandmark: (id) => setHoveredId(id),
        onContextLost: (lost) => setContextLost(lost),
      },
      labelElementsRef.current
    );
    sceneManagerRef.current = manager;

    return () => {
      manager.dispose();
      sceneManagerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key.toLowerCase() === 'h') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSelectedId(null);
        sceneManagerRef.current?.setSelectedLandmark(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectLandmark = useCallback((id: string) => {
    setSelectedId(id);
    sceneManagerRef.current?.focusLandmark(id);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedId(null);
    sceneManagerRef.current?.setSelectedLandmark(null);
  }, []);

  const handlePresetClick = useCallback((presetId: string) => {
    setActivePreset(presetId);
    setSelectedId(null);
    sceneManagerRef.current?.setSelectedLandmark(null);
    sceneManagerRef.current?.setCameraPreset(presetId);
  }, []);

  const handleTimeChange = useCallback((mode: TimeOfDay) => {
    setTimeOfDay(mode);
    sceneManagerRef.current?.setTimeOfDay(mode);
  }, []);

  const handleToggleLabels = useCallback(() => {
    setShowLabels((prev) => {
      const next = !prev;
      sceneManagerRef.current?.setLabelsVisible(next);
      return next;
    });
  }, []);

  const handleToggleAutoRotate = useCallback(() => {
    setAutoRotate((prev) => {
      const next = !prev;
      sceneManagerRef.current?.setAutoRotate(next);
      return next;
    });
  }, []);

  const setLabelRef = useCallback((id: string) => {
    return (el: HTMLButtonElement | null) => {
      if (el) {
        labelElementsRef.current.set(id, el);
      } else {
        labelElementsRef.current.delete(id);
      }
    };
  }, []);

  const isDarkUi = timeOfDay === 'night';

  return (
    <div className="relative w-screen h-screen overflow-hidden select-none">
      {/* Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/90 text-white p-6">
          <div className="max-w-md rounded-2xl bg-slate-800 border border-slate-700 p-6 text-center shadow-xl">
            <h2 className="font-display text-lg font-bold">กำลังกู้คืนการแสดงผล 3 มิติ</h2>
            <p className="mt-2 text-sm text-slate-300">
              การเชื่อมต่อกราฟิก WebGL ถูกพักชั่วคราว กรุณารอสักครู่หรือรีเฟรชหน้าเว็บ
            </p>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Title Block (Zero viewport occlusion) */}
      <header
        className={`pointer-events-auto fixed top-4 left-4 z-20 rounded-xl border px-4 py-2.5 shadow-sm transition-colors duration-200 ${
          isDarkUi
            ? 'bg-slate-900/95 border-slate-700 text-slate-100'
            : 'bg-white/95 border-slate-200 text-slate-900'
        }`}
      >
        <h1 className="font-display text-base sm:text-lg font-bold leading-tight whitespace-nowrap">
          วิทยาลัยเทคโนโลยีพณิชยการเชียงใหม่
        </h1>
        <p
          className={`mt-0.5 text-xs whitespace-nowrap ${
            isDarkUi ? 'text-slate-400' : 'text-slate-600'
          }`}
        >
          แผนที่โรงเรียน 3 มิติ · Chiangmai Commercial Technological College
        </p>
      </header>

      {/* Projected 3D Building Labels Layer */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {CAMPUS_LANDMARKS.map((lm) => {
          const isSelected = selectedId === lm.id;
          const isHovered = hoveredId === lm.id;
          const matchesFilter =
            activeCategory === 'all' || lm.category === activeCategory;
          if (!matchesFilter) return null;

          return (
            <button
              key={lm.id}
              ref={setLabelRef(lm.id)}
              type="button"
              onClick={() => handleSelectLandmark(lm.id)}
              className={`absolute top-0 left-0 rounded-lg border px-2.5 py-1 text-xs font-semibold whitespace-nowrap shadow-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-sky-500 ${
                !showLabels ? 'opacity-0 pointer-events-none' : 'opacity-100'
              } ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900'
                  : isHovered
                    ? 'bg-sky-600 text-white border-sky-700'
                    : isDarkUi
                      ? 'bg-slate-900/95 text-slate-100 border-slate-700 hover:bg-slate-800'
                      : 'bg-white/95 text-slate-900 border-slate-200 hover:bg-slate-900 hover:text-white'
              }`}
            >
              {lm.name}
            </button>
          );
        })}
      </div>

      {/* Selected Building Detail Card (Anchored cleanly above bottom dock) */}
      {selectedLandmark && (
        <aside
          aria-live="polite"
          className={`pointer-events-auto fixed left-1/2 z-20 -translate-x-1/2 w-[min(580px,94vw)] rounded-2xl border p-4 shadow-lg transition-all duration-200 ${
            dockCollapsed ? 'bottom-14' : 'bottom-[124px] sm:bottom-[108px]'
          } ${
            isDarkUi
              ? 'bg-slate-900/95 border-slate-700 text-slate-100'
              : 'bg-white/96 border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div
                className={`text-xs font-medium flex items-center gap-1.5 ${
                  isDarkUi ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                <span>{selectedLandmark.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{selectedLandmark.englishName}</span>
              </div>
              <h2 className="font-display text-lg font-bold mt-0.5 truncate">
                {selectedLandmark.name}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handlePresetClick('overview')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  isDarkUi
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                มุมมองรวม
              </button>
              <button
                type="button"
                onClick={handleClearSelection}
                aria-label="ปิดรายละเอียดอาคาร"
                className={`p-1.5 rounded-lg border transition-colors ${
                  isDarkUi
                    ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <p
            className={`mt-2 text-sm leading-relaxed ${
              isDarkUi ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            {selectedLandmark.description}
          </p>

          <div
            className={`mt-2.5 pt-2.5 border-t flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${
              isDarkUi
                ? 'border-slate-800 text-slate-300'
                : 'border-slate-100 text-slate-600'
            }`}
          >
            {selectedLandmark.highlights.map((hl, idx) => (
              <span key={hl} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                {idx > 0 && <span aria-hidden="true">·</span>}
                <span>{hl}</span>
              </span>
            ))}
          </div>
        </aside>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        className={`pointer-events-auto fixed bottom-4 left-1/2 z-30 -translate-x-1/2 w-[min(960px,95vw)] transition-transform duration-300 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%+20px)]' : 'translate-y-0'
        }`}
      >
        {/* Collapse / Expand Handle */}
        <button
          type="button"
          onClick={() => setDockCollapsed((prev) => !prev)}
          aria-expanded={!dockCollapsed}
          title="สลับการแสดงแถบควบคุม (ปุ่ม H)"
          className={`absolute -top-9 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-t-xl rounded-b-md border px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-colors whitespace-nowrap ${
            isDarkUi
              ? 'bg-slate-900/95 border-slate-700 text-slate-100 hover:bg-slate-800'
              : 'bg-white/95 border-slate-200 text-slate-800 hover:bg-slate-50'
          }`}
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>แสดงแถบควบคุม</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>ซ่อนแถบควบคุม</span>
            </>
          )}
        </button>

        <nav
          aria-label="แถบควบคุมแผนที่ 3 มิติ"
          className={`rounded-2xl border p-2.5 shadow-xl transition-colors duration-200 ${
            isDarkUi
              ? 'bg-slate-900/95 border-slate-700 text-slate-100'
              : 'bg-white/96 border-slate-200 text-slate-900'
          }`}
        >
          {/* Row 1: Camera Presets + Quick Building Jump */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-slate-800">
            <div className="dock-scroll flex items-center gap-1 overflow-x-auto max-w-full">
              <span
                className={`inline-flex items-center gap-1 px-2 text-xs font-medium whitespace-nowrap shrink-0 ${
                  isDarkUi ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                มุมกล้อง
              </span>
              {CAMERA_PRESETS.map((preset) => {
                const isActive = activePreset === preset.id && !selectedId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePresetClick(preset.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-sky-600 text-white'
                        : isDarkUi
                          ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="relative flex items-center">
                <MapPin
                  className={`w-3.5 h-3.5 absolute left-2.5 pointer-events-none ${
                    isDarkUi ? 'text-slate-400' : 'text-slate-500'
                  }`}
                />
                <select
                  aria-label="เลือกอาคารหรือสถานที่"
                  value={selectedId ?? ''}
                  onChange={(e) => {
                    if (e.target.value) handleSelectLandmark(e.target.value);
                  }}
                  className={`pl-7 pr-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-500 ${
                    isDarkUi
                      ? 'bg-slate-800 border-slate-700 text-slate-100'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <option value="">ไปยังอาคาร / สถานที่ ({filteredLandmarks.length})</option>
                  {filteredLandmarks.map((lm) => (
                    <option key={lm.id} value={lm.id}>
                      {lm.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Row 2: Category Filters, Lighting, View Toggles & Single-File HTML Export */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="dock-scroll flex items-center gap-1 overflow-x-auto">
              {CATEGORY_OPTIONS.map((cat) => {
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? isDarkUi
                          ? 'bg-slate-100 text-slate-900'
                          : 'bg-slate-900 text-white'
                        : isDarkUi
                          ? 'text-slate-300 hover:bg-slate-800'
                          : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {/* Time of Day */}
              <div
                className={`inline-flex items-center rounded-lg p-0.5 ${
                  isDarkUi ? 'bg-slate-800' : 'bg-slate-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleTimeChange('day')}
                  aria-label="แสงกลางวัน"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    timeOfDay === 'day'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : isDarkUi
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>กลางวัน</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTimeChange('sunset')}
                  aria-label="แสงยามเย็น"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    timeOfDay === 'sunset'
                      ? 'bg-amber-500 text-white shadow-xs'
                      : isDarkUi
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sunset className="w-3.5 h-3.5" />
                  <span>เย็น</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTimeChange('night')}
                  aria-label="แสงกลางคืน"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    timeOfDay === 'night'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : isDarkUi
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>ค่ำคืน</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleToggleLabels}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                  showLabels
                    ? isDarkUi
                      ? 'bg-slate-800 border-slate-600 text-white'
                      : 'bg-sky-50 border-sky-200 text-sky-800'
                    : isDarkUi
                      ? 'bg-slate-900 border-slate-700 text-slate-400'
                      : 'bg-white border-slate-200 text-slate-500'
                }`}
              >
                {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>ป้ายชื่อ</span>
              </button>

              <button
                type="button"
                onClick={handleToggleAutoRotate}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                  autoRotate
                    ? 'bg-sky-600 border-sky-600 text-white'
                    : isDarkUi
                      ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>หมุนอัตโนมัติ</span>
              </button>

              <button
                type="button"
                onClick={downloadStandaloneHtml}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>ดาวน์โหลด HTML</span>
              </button>
            </div>
          </div>
        </nav>
      </div>
    </div>
  );
}
