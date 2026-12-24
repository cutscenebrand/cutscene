import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useSettings } from "../../context/SettingsContext";
import { useAuth } from "../../context/AuthContext";
import { Layers, Save, Upload, Loader2, Info, Eye, DollarSign, Plus, Trash2, Edit2, CheckCircle2, Star, Scissors } from "lucide-react";
import toast from "react-hot-toast";
import { API_BASE_URL } from "../../config";
import { DEFAULT_SHEET_TEMPLATES, StickerSheetTemplate } from "../../constants/sheetBuilder";
import { getDirectDriveLink, getImageUrl } from "../../lib/utils";

export function SheetTemplateManager() {
  const { settings, updateSettings } = useSettings();
  const { token } = useAuth();

  const [templates, setTemplates] = useState<StickerSheetTemplate[]>(DEFAULT_SHEET_TEMPLATES);
  const [activeTemplateId, setActiveTemplateId] = useState<string>("");
  const [editingTemplate, setEditingTemplate] = useState<StickerSheetTemplate | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (settings?.stickerSheetTemplates && settings.stickerSheetTemplates.length > 0) {
      setTemplates(settings.stickerSheetTemplates);
      if (!activeTemplateId) {
        const def = settings.stickerSheetTemplates.find(t => t.isDefault) || settings.stickerSheetTemplates[0];
        setActiveTemplateId(def.id);
      }
    } else {
      setTemplates(DEFAULT_SHEET_TEMPLATES);
      if (!activeTemplateId) {
        setActiveTemplateId(DEFAULT_SHEET_TEMPLATES[0].id);
      }
    }
  }, [settings]);

  const activeTemplate = templates.find(t => t.id === activeTemplateId) || templates[0] || DEFAULT_SHEET_TEMPLATES[0];

  const handleOpenAddModal = () => {
    const newId = `template-${Date.now()}`;
    setEditingTemplate({
      id: newId,
      name: "شيت استيكرات جديد",
      widthMm: 148,
      heightMm: 210,
      imageUrl: "",
      safeArea: {
        x: 10,
        y: 10,
        width: 128,
        height: 190,
      },
      pricePerSheet: 100,
      description: "مقاس A5 مخصص",
      isDefault: templates.length === 0,
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (templateToEdit: StickerSheetTemplate) => {
    setEditingTemplate({ ...templateToEdit, safeArea: { ...templateToEdit.safeArea } });
    setIsModalOpen(true);
  };

  const handleSaveTemplatesToSettings = async (newTemplatesList: StickerSheetTemplate[]) => {
    setIsSaving(true);
    const toastId = toast.loading("جاري حفظ قوالب الشيتات...");
    try {
      await updateSettings({
        stickerSheetTemplates: newTemplatesList,
      });
      toast.dismiss(toastId);
      toast.success("تم حفظ قوالب الشيتات بنجاح! ✨");
    } catch (err: any) {
      toast.dismiss(toastId);
      toast.error(err.message || "فشل في حفظ القوالب");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveModalTemplate = () => {
    if (!editingTemplate) return;
    if (!editingTemplate.name.trim()) {
      toast.error("يرجى إدخال اسم القالب");
      return;
    }

    let updatedList = [...templates];
    const existingIndex = updatedList.findIndex(t => t.id === editingTemplate.id);

    // If marked as default, un-default others
    if (editingTemplate.isDefault) {
      updatedList = updatedList.map(t => ({ ...t, isDefault: false }));
    }

    if (existingIndex >= 0) {
      updatedList[existingIndex] = editingTemplate;
    } else {
      updatedList.push(editingTemplate);
    }

    // Ensure at least one default
    if (!updatedList.some(t => t.isDefault)) {
      updatedList[0].isDefault = true;
    }

    setTemplates(updatedList);
    setActiveTemplateId(editingTemplate.id);
    setIsModalOpen(false);
    setEditingTemplate(null);

    handleSaveTemplatesToSettings(updatedList);
  };

  const handleDeleteTemplate = (idToDelete: string) => {
    if (templates.length <= 1) {
      toast.error("لا يمكن حذف القالب الوحيد المتبقي!");
      return;
    }
    if (!window.confirm("هل أنت أصلًا متاكد من حذف هذا القالب؟")) return;

    let updatedList = templates.filter(t => t.id !== idToDelete);
    if (!updatedList.some(t => t.isDefault)) {
      updatedList[0].isDefault = true;
    }

    setTemplates(updatedList);
    if (activeTemplateId === idToDelete) {
      setActiveTemplateId(updatedList[0].id);
    }
    handleSaveTemplatesToSettings(updatedList);
  };

  const handleSetDefault = (idToDefault: string) => {
    const updatedList = templates.map(t => ({
      ...t,
      isDefault: t.id === idToDefault,
    }));
    setTemplates(updatedList);
    handleSaveTemplatesToSettings(updatedList);
  };

  const uploadFile = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const formData = new FormData();
      formData.append("file", file);

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const data = JSON.parse(xhr.responseText);
            resolve(data.url);
          } catch (e) {
            reject(new Error("Invalid response from server"));
          }
        } else {
          reject(new Error(`Upload failed: ${xhr.status}`));
        }
      };
      xhr.onerror = () => reject(new Error("Upload failed"));
      xhr.open("POST", `${API_BASE_URL}/api/upload`);
      if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      xhr.send(formData);
    });
  };

  // Convert safe area mm to container % for preview
  const wMm = activeTemplate ? (activeTemplate.widthMm || 148) : 148;
  const hMm = activeTemplate ? (activeTemplate.heightMm || 210) : 210;
  const safeArea = activeTemplate ? activeTemplate.safeArea : { x: 10, y: 10, width: 128, height: 190 };

  const leftPct = (safeArea.x / wMm) * 100;
  const topPct = (safeArea.y / hMm) * 100;
  const widthPct = (safeArea.width / wMm) * 100;
  const heightPct = (safeArea.height / hMm) * 100;

  // Compute preview box dimensions
  const previewHeightPx = 420;
  const previewWidthPx = Math.round((wMm / hMm) * previewHeightPx);

  return (
    <div className="space-y-8 pb-20 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-brand text-3xl font-black uppercase tracking-tighter text-brand-dark italic flex items-center gap-3">
            <Layers className="h-8 w-8 text-brand-primary" />
            إدارة قوالب شيت الاستيكرات (Multiple Sheet Templates)
          </h1>
          <p className="text-xs text-brand-dark/60 uppercase tracking-[0.2em] mt-1">
            أنشئ وعدّل قوالب الشيتات المتاحة للعملاء (A5, A4, A3, Custom Sizes)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
          <Link
            to="/admin/sheet-builder"
            className="rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3 text-sm font-bold text-white hover:opacity-90 transition-all flex items-center gap-2 shadow-lg shadow-blue-500/20"
          >
            <Scissors className="h-4 w-4" />
            <span>استوديو شيت الإدارة (Sheet Studio) ⚡</span>
          </Link>

          <button
            onClick={handleOpenAddModal}
            className="rounded-2xl bg-brand-primary px-5 py-3 text-sm font-bold text-white hover:bg-brand-light transition-all flex items-center gap-2 shadow-lg shadow-brand-primary/20"
          >
            <Plus className="h-5 w-5" />
            إضافة قالب شيت جديد
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Templates List */}
        <div className="lg:col-span-6 space-y-4">
          <h2 className="text-sm font-black uppercase tracking-wider text-brand-dark/70">
            القوالب المتاحة في المتجر ({templates.length})
          </h2>

          <div className="space-y-3">
            {templates.map((tpl) => {
              const isSelected = tpl.id === activeTemplateId;
              return (
                <div
                  key={tpl.id}
                  onClick={() => setActiveTemplateId(tpl.id)}
                  className={`p-5 rounded-3xl border transition-all cursor-pointer flex items-center justify-between gap-4 bg-white ${
                    isSelected ? "border-brand-primary ring-2 ring-brand-primary/20 shadow-md" : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-base text-brand-dark">{tpl.name}</span>
                      {tpl.isDefault && (
                        <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                          افتراضي
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500">
                      الأبعاد: <span className="font-mono font-bold">{tpl.widthMm} × {tpl.heightMm} mm</span> | السعر: <span className="font-bold text-emerald-600">{tpl.pricePerSheet} ج.م</span>
                    </p>
                    {tpl.description && (
                      <p className="text-[11px] text-gray-400 italic line-clamp-1">{tpl.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    {!tpl.isDefault && (
                      <button
                        type="button"
                        onClick={() => handleSetDefault(tpl.id)}
                        className="p-2 rounded-xl text-gray-400 hover:text-amber-600 hover:bg-amber-50"
                        title="جعل القالب افتراضي"
                      >
                        <Star className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(tpl)}
                      className="p-2 rounded-xl text-gray-600 hover:text-brand-primary hover:bg-brand-primary/10"
                      title="تعديل القالب"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      className="p-2 rounded-xl text-gray-400 hover:text-red-600 hover:bg-red-50"
                      title="حذف القالب"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Visual Preview of Selected Template */}
        <div className="lg:col-span-6 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-4 pb-2 border-b border-gray-100">
            <div>
              <h2 className="text-sm font-black uppercase tracking-widest text-brand-dark/70 flex items-center gap-2">
                <Eye className="h-4 w-4 text-brand-primary" />
                معاينة القالب المحدد: {activeTemplate.name}
              </h2>
              <p className="text-[11px] text-gray-400 mt-0.5">
                سعر الشيت: <span className="font-bold text-emerald-600">{activeTemplate.pricePerSheet} ج.م</span>
              </p>
            </div>
            <span className="text-[10px] font-mono text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full font-bold">
              {wMm}x{hMm} mm
            </span>
          </div>

          <div
            className="relative bg-gray-100 rounded-xl overflow-hidden border-2 border-dashed border-gray-300 shadow-md transition-all"
            style={{
              width: `${previewWidthPx}px`,
              height: `${previewHeightPx}px`,
              backgroundImage: activeTemplate.imageUrl ? `url(${getImageUrl(activeTemplate.imageUrl)})` : undefined,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            {!activeTemplate.imageUrl && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-brand-dark/40">
                <Layers className="h-12 w-12 mb-2" />
                <p className="text-xs font-bold uppercase tracking-wider">لا توجد خلفية إطار للشيت</p>
                <p className="text-[10px] mt-1">يمكنك رفع صورة خلفية في إعدادات القالب</p>
              </div>
            )}

            {/* Safe Area Overlay Box */}
            <div
              className="absolute border-2 border-emerald-500 bg-emerald-500/15 backdrop-blur-[1px] transition-all flex flex-col justify-between p-2"
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                width: `${widthPct}%`,
                height: `${heightPct}%`,
              }}
            >
              <div className="text-[9px] font-mono font-black text-emerald-800 bg-white/90 px-1.5 py-0.5 rounded shadow-sm self-start">
                Safe Area ({safeArea.width}x{safeArea.height}mm)
              </div>
              <div className="text-[9px] font-mono text-emerald-800 bg-white/90 px-1.5 py-0.5 rounded shadow-sm self-end">
                X:{safeArea.x}mm Y:{safeArea.y}mm
              </div>
            </div>
          </div>

          <div className="mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1 w-full">
            <p className="font-bold flex items-center gap-1">
              <Info className="h-4 w-4 text-amber-600" />
              توضيح للـ Safe Area:
            </p>
            <p className="text-[11px] leading-relaxed">
              تأكد من أن حدود Safe Area تناسب الإطار الخارجي لطباعة الاستيكرات حتى لا تتقاطع الاستيكرات مع حواف الورقة.
            </p>
          </div>
        </div>
      </div>

      {/* Add / Edit Template Modal */}
      {isModalOpen && editingTemplate && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-6 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <h2 className="text-lg font-black uppercase tracking-wider text-brand-dark">
                {editingTemplate.id ? "تعديل قالب شيت" : "إضافة قالب شيت جديد"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-sm">
              {/* Template Name */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">اسم القالب (مثلاً: شيت A5 قياسي)</label>
                <input
                  type="text"
                  value={editingTemplate.name}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                  placeholder="مثال: شيت A4 سينمائي"
                  className="w-full rounded-2xl border border-gray-200 p-3 bg-gray-50 focus:border-brand-primary focus:outline-none font-bold"
                />
              </div>

              {/* Preset dimensions buttons */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">المقاسات السريعة</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTemplate({
                      ...editingTemplate,
                      widthMm: 148,
                      heightMm: 210,
                      safeArea: { x: 10, y: 10, width: 128, height: 190 }
                    })}
                    className="px-3 py-1.5 rounded-xl border border-gray-200 bg-gray-100 text-xs font-bold hover:bg-gray-200"
                  >
                    A5 (148x210 mm)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingTemplate({
                      ...editingTemplate,
                      widthMm: 210,
                      heightMm: 297,
                      safeArea: { x: 12, y: 12, width: 186, height: 273 }
                    })}
                    className="px-3 py-1.5 rounded-xl border border-gray-200 bg-gray-100 text-xs font-bold hover:bg-gray-200"
                  >
                    A4 (210x297 mm)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingTemplate({
                      ...editingTemplate,
                      widthMm: 297,
                      heightMm: 420,
                      safeArea: { x: 15, y: 15, width: 267, height: 390 }
                    })}
                    className="px-3 py-1.5 rounded-xl border border-gray-200 bg-gray-100 text-xs font-bold hover:bg-gray-200"
                  >
                    A3 (297x420 mm)
                  </button>
                </div>
              </div>

              {/* Dimensions Width & Height */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">عرض الورقة (mm)</label>
                  <input
                    type="number"
                    min="50"
                    value={editingTemplate.widthMm}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, widthMm: parseFloat(e.target.value) || 100 })}
                    className="w-full rounded-2xl border border-gray-200 p-3 bg-gray-50 focus:border-brand-primary focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">ارتفاع الورقة (mm)</label>
                  <input
                    type="number"
                    min="50"
                    value={editingTemplate.heightMm}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, heightMm: parseFloat(e.target.value) || 100 })}
                    className="w-full rounded-2xl border border-gray-200 p-3 bg-gray-50 focus:border-brand-primary focus:outline-none font-mono"
                  />
                </div>
              </div>

              {/* Price Per Sheet */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">سعر الشيت الكامل (ج.م)</label>
                <input
                  type="number"
                  min="0"
                  value={editingTemplate.pricePerSheet}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, pricePerSheet: parseFloat(e.target.value) || 0 })}
                  className="w-full rounded-2xl border border-gray-200 p-3 bg-gray-50 focus:border-brand-primary focus:outline-none font-bold text-emerald-600"
                />
              </div>

              {/* Template Background Image URL / File Upload */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">صورة إطار خلفية الشيت (اختر أو ارفع صورة)</label>
                <input
                  type="url"
                  value={editingTemplate.imageUrl}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, imageUrl: getDirectDriveLink(e.target.value) })}
                  placeholder="رابط الصورة أو جوجل درايف..."
                  className="w-full rounded-2xl border border-gray-200 p-3 bg-gray-50 focus:border-brand-primary focus:outline-none text-xs"
                />
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isUploading}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setIsUploading(true);
                      try {
                        const url = await uploadFile(file);
                        setEditingTemplate((prev) => prev ? ({ ...prev, imageUrl: url }) : null);
                        toast.success("تم رفع الصورة بنجاح!");
                      } catch (err: any) {
                        toast.error(err.message || "فشل رفع الصورة");
                      } finally {
                        setIsUploading(false);
                        e.target.value = "";
                      }
                    }}
                    className="text-xs text-brand-dark/70 file:mr-4 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-brand-primary/10 file:text-brand-primary hover:file:bg-brand-primary/20"
                  />
                  {isUploading && <Loader2 className="h-4 w-4 animate-spin text-brand-primary" />}
                </div>
              </div>

              {/* Safe Area Controls */}
              <div className="border-t border-gray-100 pt-3">
                <label className="block text-xs font-bold text-gray-700 mb-2">أبعاد منطقة الاستيكرات المسموحة (Safe Area in mm)</label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] text-gray-500 block mb-0.5">X (الهامش من اليسار mm)</label>
                    <input
                      type="number"
                      min="0"
                      value={editingTemplate.safeArea.x}
                      onChange={(e) => setEditingTemplate({
                        ...editingTemplate,
                        safeArea: { ...editingTemplate.safeArea, x: parseFloat(e.target.value) || 0 }
                      })}
                      className="w-full rounded-xl border border-gray-200 p-2.5 bg-gray-50 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 block mb-0.5">Y (الهامش من الأعلى mm)</label>
                    <input
                      type="number"
                      min="0"
                      value={editingTemplate.safeArea.y}
                      onChange={(e) => setEditingTemplate({
                        ...editingTemplate,
                        safeArea: { ...editingTemplate.safeArea, y: parseFloat(e.target.value) || 0 }
                      })}
                      className="w-full rounded-xl border border-gray-200 p-2.5 bg-gray-50 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 block mb-0.5">العرض المتاح (Width mm)</label>
                    <input
                      type="number"
                      min="10"
                      value={editingTemplate.safeArea.width}
                      onChange={(e) => setEditingTemplate({
                        ...editingTemplate,
                        safeArea: { ...editingTemplate.safeArea, width: parseFloat(e.target.value) || 10 }
                      })}
                      className="w-full rounded-xl border border-gray-200 p-2.5 bg-gray-50 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 block mb-0.5">الارتفاع المتاح (Height mm)</label>
                    <input
                      type="number"
                      min="10"
                      value={editingTemplate.safeArea.height}
                      onChange={(e) => setEditingTemplate({
                        ...editingTemplate,
                        safeArea: { ...editingTemplate.safeArea, height: parseFloat(e.target.value) || 10 }
                      })}
                      className="w-full rounded-xl border border-gray-200 p-2.5 bg-gray-50 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">وصف القالب (توضيح للعميل)</label>
                <input
                  type="text"
                  value={editingTemplate.description || ""}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, description: e.target.value })}
                  placeholder="مثال: ورقة استيكرات مقاس A5 جودة عالية مقاومة للماء"
                  className="w-full rounded-2xl border border-gray-200 p-3 bg-gray-50 text-xs"
                />
              </div>

              {/* Default checkbox */}
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="isDefaultCheckbox"
                  checked={editingTemplate.isDefault || false}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, isDefault: e.target.checked })}
                  className="rounded h-4 w-4 text-brand-primary border-gray-300"
                />
                <label htmlFor="isDefaultCheckbox" className="text-xs font-bold text-gray-700">
                  تعيين كـ قالب افتراضي أساسي في المتجر
                </label>
              </div>
            </div>

            <div className="flex gap-3 pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="flex-1 py-3 rounded-2xl border border-gray-200 font-bold text-xs text-gray-600 hover:bg-gray-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSaveModalTemplate}
                className="flex-1 py-3 rounded-2xl bg-brand-primary font-bold text-xs text-white hover:bg-brand-light shadow-lg shadow-brand-primary/20"
              >
                حفظ القالب
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

